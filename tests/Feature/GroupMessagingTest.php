<?php

namespace Tests\Feature;

use App\Actions\DeleteUserAccount;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class GroupMessagingTest extends TestCase
{
    use RefreshDatabase;

    public function test_administrators_can_manage_group_members_and_collaborators_only_see_their_groups(): void
    {
        Storage::fake('local');
        $admin = User::factory()->create(['role' => 'admin']);
        $alice = User::factory()->create(['role' => 'collaborator', 'name' => 'Alice Martin']);
        $bob = User::factory()->create(['role' => 'collaborator', 'name' => 'Bob Laurent']);
        $charlie = User::factory()->create(['role' => 'collaborator', 'name' => 'Charlie Petit']);
        $outsider = User::factory()->create(['role' => 'collaborator']);

        $this->actingAs($admin)->post(route('messages.groups.store'), [
            'name' => 'Équipe projet',
            'member_ids' => [$alice->id, $bob->id],
            'photo' => UploadedFile::fake()->image('equipe.png', 32, 32),
        ])->assertRedirect();

        $group = Conversation::query()->where('type', Conversation::TYPE_GROUP)->firstOrFail();
        $this->assertSame('Équipe projet', $group->name);
        $this->assertSame($admin->id, $group->created_by);
        $this->assertEqualsCanonicalizing([$admin->id, $alice->id, $bob->id], $group->members()->pluck('users.id')->all());
        Storage::disk('local')->assertExists($group->photo_path);

        $this->actingAs($alice)->get(route('messages.index', ['view' => 'groups', 'conversation' => $group->id]))
            ->assertInertia(fn (Assert $page) => $page->component('Messages/Index')
                ->where('view', 'groups')
                ->where('selectedGroup.name', 'Équipe projet')
                ->where('selectedGroup.member_count', 3)
                ->has('selectedParticipants', 3)
                ->has('conversations', 1));
        $this->actingAs($outsider)->get(route('messages.index', ['view' => 'groups']))
            ->assertInertia(fn (Assert $page) => $page->has('conversations', 0));
        $this->actingAs($outsider)->get(route('messages.index', ['view' => 'groups', 'conversation' => $group->id]))->assertNotFound();
        $this->actingAs($outsider)->get(route('messages.groups.photo', $group))->assertNotFound();

        $this->actingAs($alice)->post(route('messages.groups.store'), [
            'name' => 'Groupe de Alice', 'member_ids' => [$charlie->id],
        ])->assertRedirect();
        $aliceGroup = Conversation::query()->where('created_by', $alice->id)->firstOrFail();
        $this->assertEqualsCanonicalizing([$alice->id, $charlie->id], $aliceGroup->members()->pluck('users.id')->all());
        $this->actingAs($alice)->get(route('messages.index', ['view' => 'groups', 'conversation' => $aliceGroup->id]))
            ->assertInertia(fn (Assert $page) => $page->where('selectedGroup.can_manage', true));

        $this->actingAs($alice)->patch(route('messages.groups.update', $aliceGroup), [
            'name' => 'Groupe Alice modifié', 'member_ids' => [$bob->id],
        ])->assertRedirect();
        $this->assertDatabaseHas('conversations', ['id' => $aliceGroup->id, 'name' => 'Groupe Alice modifié']);
        $this->actingAs($admin)->patch(route('messages.groups.update', $aliceGroup), [
            'name' => 'Groupe supervisé', 'member_ids' => [$alice->id, $charlie->id],
        ])->assertRedirect();
        $this->assertDatabaseHas('conversations', ['id' => $aliceGroup->id, 'name' => 'Groupe supervisé', 'created_by' => $alice->id]);
        $this->actingAs($bob)->patch(route('messages.groups.update', $group), [
            'name' => 'Interdit', 'member_ids' => [$alice->id, $bob->id],
        ])->assertForbidden();
        $this->actingAs($alice)->delete(route('messages.groups.destroy', $group))->assertForbidden();

        $oldPhotoPath = $group->photo_path;
        $this->actingAs($admin)->patch(route('messages.groups.update', $group), [
            'name' => 'Équipe mise à jour',
            'member_ids' => [$alice->id, $charlie->id],
            'photo' => UploadedFile::fake()->image('nouvelle-equipe.png', 40, 40),
        ])->assertRedirect();
        $group->refresh();
        $this->assertSame('Équipe mise à jour', $group->name);
        $this->assertEqualsCanonicalizing([$admin->id, $alice->id, $charlie->id], $group->members()->pluck('users.id')->all());
        Storage::disk('local')->assertMissing($oldPhotoPath);
        Storage::disk('local')->assertExists($group->photo_path);

        $this->actingAs($alice)->post(route('messages.store', $group), ['body' => 'Message à conserver.'])->assertRedirect();
        $message = $group->messages()->firstOrFail();
        $newPhotoPath = $group->photo_path;
        $this->actingAs($admin)->delete(route('messages.groups.destroy', $group))->assertRedirect();
        $this->assertNotNull($group->fresh()->deleted_at);
        $this->assertDatabaseHas('messages', ['id' => $message->id, 'body' => 'Message à conserver.']);
        Storage::disk('local')->assertExists($newPhotoPath);
    }

    public function test_group_messages_support_attachments_stickers_replies_edits_and_unread_counts(): void
    {
        Storage::fake('local');
        $admin = User::factory()->create(['role' => 'admin']);
        $alice = User::factory()->create(['role' => 'collaborator']);
        $bob = User::factory()->create(['role' => 'collaborator']);
        $outsider = User::factory()->create(['role' => 'collaborator']);
        $group = Conversation::query()->create([
            'type' => Conversation::TYPE_GROUP,
            'name' => 'Discussion',
            'created_by' => $admin->id,
        ]);
        $group->members()->sync([$admin->id, $alice->id, $bob->id]);

        $pdf = UploadedFile::fake()->createWithContent('brief.pdf', "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF");
        $this->actingAs($alice)->post(route('messages.store', $group), [
            'body' => 'Voici le document.', 'attachment' => $pdf,
        ])->assertRedirect();
        $original = $group->messages()->firstOrFail();
        Storage::disk('local')->assertExists($original->attachment_path);
        $this->assertSame(1, Message::unreadCountFor($bob));
        $this->actingAs($bob)->get(route('messages.unread-count'))->assertJson(['unread_count' => 1]);

        $this->actingAs($bob)->get(route('messages.index', ['view' => 'groups', 'conversation' => $group->id]))
            ->assertInertia(fn (Assert $page) => $page->has('messages', 1)
                ->where('messages.0.attachment_name', 'brief.pdf'));
        $this->assertSame(0, Message::unreadCountFor($bob));
        $this->actingAs($bob)->get(route('messages.unread-count'))->assertJson(['unread_count' => 0]);
        $this->actingAs($bob)->get(route('messages.attachment', $original))->assertOk();
        $this->actingAs($outsider)->get(route('messages.download', $original))->assertNotFound();

        $this->actingAs($bob)->post(route('messages.store', $group), [
            'body' => 'Réponse avec citation.', 'reply_to_id' => $original->id,
        ])->assertRedirect();
        $reply = $group->messages()->latest('id')->firstOrFail();
        $this->assertSame($original->id, $reply->reply_to_id);
        $this->actingAs($bob)->get(route('messages.index', ['view' => 'groups', 'conversation' => $group->id]))
            ->assertInertia(fn (Assert $page) => $page->where('messages.1.reply_to.sender_name', $alice->name)
                ->where('messages.1.reply_to.body', 'Voici le document.'));

        $this->actingAs($alice)->patch(route('messages.update', $reply), ['body' => 'Réponse corrigée.'])->assertForbidden();
        $this->actingAs($bob)->patch(route('messages.update', $reply), ['body' => 'Réponse corrigée.'])->assertRedirect();
        $reply->refresh();
        $this->assertSame('Réponse corrigée.', $reply->body);
        $this->assertNotNull($reply->edited_at);
        $this->actingAs($bob)->get(route('messages.index', ['view' => 'groups', 'conversation' => $group->id]))
            ->assertInertia(fn (Assert $page) => $page->where('messages.1.body', 'Réponse corrigée.')
                ->has('messages.1.edited_at'));
        $this->actingAs($alice)->getJson(route('messages.updates', [
            'view' => 'groups',
            'conversation' => $group->id,
            'after_id' => $reply->id,
            'message_ids' => (string) $reply->id,
        ]))->assertOk()->assertJsonPath('reaction_states.0.message.body', 'Réponse corrigée.')
            ->assertJsonPath('reaction_states.0.message.edited_at', $reply->edited_at->toIso8601String());

        $this->actingAs($bob)->post(route('messages.store', $group), ['type' => 'sticker', 'sticker_key' => 'runner'])
            ->assertRedirect();
        $this->assertDatabaseHas('messages', ['conversation_id' => $group->id, 'type' => 'sticker', 'sticker_key' => 'runner']);

        $image = UploadedFile::fake()->image('photo.png', 32, 32);
        $this->actingAs($bob)->post(route('messages.store', $group), ['attachment' => $image])->assertRedirect();
        $this->assertNotNull($group->messages()->latest('id')->firstOrFail()->attachment_path);

        $document = UploadedFile::fake()->createWithContent('notes.txt', 'Fichier partagé dans le groupe.');
        $this->actingAs($alice)->post(route('messages.store', $group), ['attachment' => $document])->assertRedirect();
        $genericFileMessage = $group->messages()->latest('id')->firstOrFail();
        $this->actingAs($bob)->get(route('messages.download', $genericFileMessage))->assertOk();
        $this->actingAs($outsider)->post(route('messages.store', $group), ['body' => 'Accès interdit'])->assertNotFound();
    }

    public function test_deleting_a_group_member_cleans_only_their_attachments_and_keeps_the_group(): void
    {
        Storage::fake('local');
        $admin = User::factory()->create(['role' => 'admin']);
        $member = User::factory()->create(['role' => 'collaborator']);
        $otherMember = User::factory()->create(['role' => 'collaborator']);
        $group = Conversation::query()->create([
            'type' => Conversation::TYPE_GROUP,
            'name' => 'Groupe conservé',
            'created_by' => $admin->id,
        ]);
        $group->members()->sync([$admin->id, $member->id, $otherMember->id]);

        $memberPath = "messages/{$group->id}/member-file.pdf";
        $otherPath = "messages/{$group->id}/other-file.pdf";
        Storage::disk('local')->put($memberPath, '%PDF');
        Storage::disk('local')->put($otherPath, '%PDF');
        $memberMessage = $group->messages()->create([
            'sender_id' => $member->id,
            'attachment_path' => $memberPath,
            'attachment_name' => 'member-file.pdf',
        ]);
        $otherMessage = $group->messages()->create([
            'sender_id' => $otherMember->id,
            'attachment_path' => $otherPath,
            'attachment_name' => 'other-file.pdf',
        ]);

        (new DeleteUserAccount)->handle($member);

        $this->assertDatabaseHas('conversations', ['id' => $group->id, 'deleted_at' => null]);
        $this->assertDatabaseMissing('conversation_participants', ['conversation_id' => $group->id, 'user_id' => $member->id]);
        $this->assertDatabaseMissing('messages', ['id' => $memberMessage->id]);
        $this->assertDatabaseHas('messages', ['id' => $otherMessage->id]);
        Storage::disk('local')->assertMissing($memberPath);
        Storage::disk('local')->assertExists($otherPath);
    }

    public function test_members_can_leave_group_owner_transfers_to_an_admin_and_empty_groups_are_archived(): void
    {
        $supervisor = User::factory()->create(['role' => 'admin']);
        $creator = User::factory()->create(['role' => 'collaborator']);
        $adminMember = User::factory()->create(['role' => 'admin']);
        $collaboratorMember = User::factory()->create(['role' => 'collaborator']);
        $group = Conversation::query()->create([
            'type' => Conversation::TYPE_GROUP,
            'name' => 'Transfert',
            'created_by' => $creator->id,
        ]);
        $group->members()->sync([$creator->id, $adminMember->id, $collaboratorMember->id]);
        DB::table('conversation_participants')->where('conversation_id', $group->id)->where('user_id', $collaboratorMember->id)
            ->update(['joined_at' => now()->subDay()]);
        DB::table('conversation_participants')->where('conversation_id', $group->id)->where('user_id', $adminMember->id)
            ->update(['joined_at' => now()]);
        $group->messages()->create(['sender_id' => $creator->id, 'body' => 'Historique à conserver.']);

        $this->actingAs($creator)->delete(route('messages.groups.leave', $group))->assertRedirect();
        $group->refresh();
        $this->assertSame($adminMember->id, $group->created_by);
        $this->assertDatabaseMissing('conversation_participants', ['conversation_id' => $group->id, 'user_id' => $creator->id]);
        $systemMessage = $group->messages()->where('type', 'system')->firstOrFail();
        $this->assertSame($adminMember->id, $systemMessage->sender_id);
        $this->assertStringContainsString($adminMember->name, $systemMessage->body);
        $this->assertTrue(Message::unreadCountFor($collaboratorMember) > 0);

        $this->actingAs($creator)->get(route('messages.index', ['view' => 'groups']))
            ->assertInertia(fn (Assert $page) => $page->has('conversations', 0));
        $this->actingAs($supervisor)->get(route('messages.index', ['view' => 'groups']))
            ->assertInertia(fn (Assert $page) => $page->has('conversations', 1)->where('conversations.0.id', $group->id));

        $lastCreator = User::factory()->create(['role' => 'collaborator']);
        $lastMember = User::factory()->create(['role' => 'collaborator']);
        $emptyingGroup = Conversation::query()->create([
            'type' => Conversation::TYPE_GROUP,
            'name' => 'À archiver',
            'created_by' => $lastCreator->id,
        ]);
        $emptyingGroup->members()->sync([$lastCreator->id, $lastMember->id]);
        $history = $emptyingGroup->messages()->create(['sender_id' => $lastCreator->id, 'body' => 'Message conservé après archivage.']);

        $this->actingAs($lastCreator)->delete(route('messages.groups.leave', $emptyingGroup))->assertRedirect();
        $this->assertSame($lastMember->id, $emptyingGroup->fresh()->created_by);
        $this->actingAs($lastMember)->delete(route('messages.groups.leave', $emptyingGroup))->assertRedirect();
        $this->assertNotNull($emptyingGroup->fresh()->deleted_at);
        $this->assertDatabaseHas('messages', ['id' => $history->id, 'body' => 'Message conservé après archivage.']);
    }
}
