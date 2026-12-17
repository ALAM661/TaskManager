<?php

namespace Tests\Feature;

use App\Actions\DeleteUserAccount;
use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PrivateMessagingTest extends TestCase
{
    use RefreshDatabase;

    public function test_private_conversations_are_limited_to_the_two_participants_even_for_admins(): void
    {
        $alice = User::factory()->create(['role' => 'collaborator', 'name' => 'Alice Martin']);
        $bob = User::factory()->create(['role' => 'collaborator', 'name' => 'Bob Laurent']);
        $admin = User::factory()->create(['role' => 'admin']);
        $outsider = User::factory()->create(['role' => 'collaborator']);

        $this->actingAs($alice)->post(route('messages.conversations.store'), ['recipient_id' => $bob->id])
            ->assertRedirect();
        $conversation = Conversation::query()->firstOrFail();
        $this->assertSame([$alice->id, $bob->id], [$conversation->user_one_id, $conversation->user_two_id]);

        $this->actingAs($bob)->post(route('messages.conversations.store'), ['recipient_id' => $alice->id])
            ->assertRedirect();
        $this->assertSame(1, Conversation::query()->count());

        $this->actingAs($alice)->post(route('messages.store', $conversation), ['body' => 'Bonjour Bob.'])
            ->assertRedirect();
        $message = Message::query()->firstOrFail();

        $this->actingAs($bob)->get(route('messages.unread-count'))->assertJson(['unread_count' => 1]);
        $this->actingAs($bob)->get(route('messages.updates', [
            'conversation' => $conversation->id,
            'after_id' => 0,
        ]))->assertOk()->assertJsonCount(1, 'messages')
            ->assertJsonPath('messages.0.body', 'Bonjour Bob.')
            ->assertJsonPath('unread_count', 0);
        $this->assertNotNull($message->fresh()->read_at);
        $this->actingAs($alice)->get(route('messages.updates', [
            'conversation' => $conversation->id,
            'after_id' => $message->id,
        ]))->assertOk()->assertJsonPath('read_message_ids.0', $message->id);

        $this->actingAs($bob)->get(route('messages.index', ['conversation' => $conversation->id]))
            ->assertInertia(fn (Assert $page) => $page->component('Messages/Index')
                ->where('selectedParticipant.name', 'Alice Martin')
                ->has('messages', 1)
                ->where('messages.0.body', 'Bonjour Bob.')
                ->where('messages.0.is_mine', false)
                ->where('unreadCount', 0));
        $this->actingAs($admin)->get(route('messages.index', ['conversation' => $conversation->id]))->assertNotFound();
        $this->actingAs($admin)->get(route('messages.updates', ['conversation' => $conversation->id]))->assertNotFound();
        $this->actingAs($outsider)->get(route('messages.attachment', $message))->assertNotFound();
        $this->actingAs($outsider)->post(route('messages.delete-for-me', $message))->assertNotFound();

        $this->actingAs($admin)->get(route('messages.index'))
            ->assertInertia(fn (Assert $page) => $page->where('isAdmin', true)
                ->has('conversations', 1)
                ->where('conversations.0.view', 'team')
                ->where('conversations.0.participants.0.name', $alice->name)
                ->where('conversations.0.participants.1.name', $bob->name)
                ->where('conversations.0.latest_message', null));
    }

    public function test_admin_conversation_list_hides_previews_while_collaborator_previews_remain_visible(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $collaborator = User::factory()->create(['role' => 'collaborator', 'name' => 'Léa Martin']);

        $this->actingAs($admin)->post(route('messages.conversations.store'), ['recipient_id' => $collaborator->id])
            ->assertRedirect();
        $conversation = Conversation::query()->firstOrFail();
        $this->actingAs($admin)->post(route('messages.store', $conversation), ['body' => 'Texte privé à ne pas prévisualiser.'])
            ->assertRedirect();

        $this->actingAs($admin)->get(route('messages.index'))
            ->assertInertia(fn (Assert $page) => $page->where('isAdmin', true)
                ->has('conversations', 1)
                ->where('conversations.0.participant.name', 'Léa Martin')
                ->where('conversations.0.latest_message', null)
                ->has('messages', 0));
        $this->actingAs($collaborator)->get(route('messages.index'))
            ->assertInertia(fn (Assert $page) => $page->where('isAdmin', false)
                ->where('conversations.0.latest_message.body', 'Texte privé à ne pas prévisualiser.'));
    }

    public function test_admin_team_conversation_view_is_read_only_audited_and_does_not_mark_messages_read(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $collaboratorOne = User::factory()->create(['role' => 'collaborator', 'name' => 'Nora Martin']);
        $collaboratorTwo = User::factory()->create(['role' => 'collaborator', 'name' => 'Hugo Petit']);
        $conversation = Conversation::query()->create([
            'user_one_id' => min($collaboratorOne->id, $collaboratorTwo->id),
            'user_two_id' => max($collaboratorOne->id, $collaboratorTwo->id),
        ]);
        $message = $conversation->messages()->create([
            'sender_id' => $collaboratorOne->id,
            'body' => 'Échange réservé à l’équipe.',
        ]);
        Log::spy();

        $this->actingAs($admin)->get(route('messages.index', [
            'view' => 'team',
            'conversation' => $conversation->id,
        ]))->assertInertia(fn (Assert $page) => $page->where('view', 'team')
            ->where('selectedConversationView', 'team')
            ->where('selectedParticipants.0.name', $collaboratorOne->name)
            ->where('selectedParticipants.1.name', $collaboratorTwo->name)
            ->where('messages.0.body', 'Échange réservé à l’équipe.')
            ->where('messages.0.is_mine', false)
            ->where('conversations.0.view', 'team')
            ->where('conversations.0.latest_message', null)
            ->where('conversations.0.unread_count', 1));

        $this->assertNull($message->fresh()->read_at);
        $this->actingAs($admin)->get(route('messages.updates', [
            'view' => 'team',
            'conversation' => $conversation->id,
            'after_id' => 0,
        ]))->assertOk()->assertJsonPath('messages.0.body', 'Échange réservé à l’équipe.');
        $this->assertNull($message->fresh()->read_at);

        $this->actingAs($admin)->post(route('messages.store', $conversation), ['body' => 'Envoi interdit'])->assertNotFound();
        $this->actingAs($admin)->post(route('messages.reactions.toggle', $message), ['emoji' => '👍'])->assertNotFound();
        $this->actingAs($admin)->post(route('messages.delete-for-everyone', $message))->assertNotFound();
        $this->actingAs($collaboratorTwo)->get(route('messages.index', [
            'view' => 'team',
            'conversation' => $conversation->id,
        ]))->assertSessionHasErrors('view');

        Log::shouldHaveReceived('info')->once()->with('Administrator consulted a team message conversation.', \Mockery::on(
            fn ($context) => $context['admin_id'] === $admin->id
                && $context['conversation_id'] === $conversation->id
                && $context['action'] === 'open',
        ));
    }

    public function test_private_attachments_can_be_previewed_downloaded_and_deleted_for_everyone(): void
    {
        Storage::fake('local');
        $sender = User::factory()->create(['role' => 'collaborator']);
        $recipient = User::factory()->create(['role' => 'collaborator']);
        $outsider = User::factory()->create(['role' => 'admin']);
        $conversation = Conversation::query()->create([
            'user_one_id' => min($sender->id, $recipient->id),
            'user_two_id' => max($sender->id, $recipient->id),
        ]);
        $this->actingAs($sender)->post(route('messages.store', $conversation), ['body' => 'Message précédent visible.'])
            ->assertRedirect();
        $previousMessage = Message::query()->firstOrFail();
        $pdf = UploadedFile::fake()->createWithContent(
            'compte-rendu.pdf',
            "%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF",
        );

        $this->actingAs($sender)->post(route('messages.store', $conversation), [
            'body' => 'Consultez le document.',
            'attachment' => $pdf,
        ])->assertRedirect();

        $message = Message::query()->latest('id')->firstOrFail();
        $storedPath = $message->attachment_path;
        Storage::disk('local')->assertExists($storedPath);

        $this->actingAs($recipient)->get(route('messages.attachment', $message))->assertOk();
        $this->actingAs($recipient)->get(route('messages.download', $message))->assertOk();
        $this->actingAs($outsider)->get(route('messages.download', $message))->assertNotFound();
        $this->actingAs($recipient)->post(route('messages.delete-for-everyone', $message))->assertForbidden();

        $this->actingAs($sender)->post(route('messages.delete-for-everyone', $message))->assertRedirect();
        $this->assertDatabaseHas('messages', [
            'id' => $message->id,
            'body' => null,
            'attachment_path' => null,
        ]);
        $this->assertNotNull($message->fresh()->deleted_for_everyone_at);
        Storage::disk('local')->assertMissing($storedPath);

        $this->actingAs($recipient)->get(route('messages.index', ['conversation' => $conversation->id]))
            ->assertInertia(fn (Assert $page) => $page->has('messages', 1)
                ->where('messages.0.id', $previousMessage->id)
                ->where('messages.0.body', 'Message précédent visible.')
                ->where('conversations.0.latest_message.body', 'Message précédent visible.'));

        $this->actingAs($recipient)->post(route('messages.delete-for-me', $previousMessage))->assertRedirect();
        $this->actingAs($recipient)->get(route('messages.index', ['conversation' => $conversation->id]))
            ->assertInertia(fn (Assert $page) => $page->has('messages', 0));
        $this->actingAs($sender)->get(route('messages.index', ['conversation' => $conversation->id]))
            ->assertInertia(fn (Assert $page) => $page->has('messages', 1)->where('messages.0.id', $previousMessage->id));
    }

    public function test_message_validation_rejects_empty_messages_and_conversation_self_messaging(): void
    {
        $user = User::factory()->create(['role' => 'collaborator']);
        $recipient = User::factory()->create(['role' => 'collaborator']);
        $conversation = Conversation::query()->create([
            'user_one_id' => min($user->id, $recipient->id),
            'user_two_id' => max($user->id, $recipient->id),
        ]);

        $this->actingAs($user)->post(route('messages.conversations.store'), ['recipient_id' => $user->id])
            ->assertStatus(422);
        $this->actingAs($user)->post(route('messages.store', $conversation), ['body' => '   '])
            ->assertSessionHasErrors('body');
        $this->actingAs($user)->post(route('messages.store', $conversation), [])->assertSessionHasErrors('body');
    }

    public function test_permanently_deleting_a_participant_removes_their_private_attachment_files(): void
    {
        Storage::fake('local');
        $participant = User::factory()->create(['role' => 'collaborator']);
        $otherParticipant = User::factory()->create(['role' => 'admin']);
        $conversation = Conversation::query()->create([
            'user_one_id' => min($participant->id, $otherParticipant->id),
            'user_two_id' => max($participant->id, $otherParticipant->id),
        ]);
        $path = "messages/{$conversation->id}/private-document.pdf";
        Storage::disk('local')->put($path, '%PDF');
        $message = $conversation->messages()->create([
            'sender_id' => $participant->id,
            'attachment_path' => $path,
            'attachment_name' => 'private-document.pdf',
            'attachment_mime' => 'application/pdf',
            'attachment_size' => 4,
        ]);

        (new DeleteUserAccount)->handle($participant);

        $this->assertDatabaseMissing('conversations', ['id' => $conversation->id]);
        $this->assertDatabaseMissing('messages', ['id' => $message->id]);
        Storage::disk('local')->assertMissing($path);
    }

    public function test_stickers_emoji_text_and_reactions_are_persisted_and_private(): void
    {
        $this->assertGreaterThanOrEqual(74, count(Message::allowedStickerKeys()));
        $this->assertContains('tiger-sleep', Message::allowedStickerKeys());
        $this->assertContains('anim-cry', Message::allowedStickerKeys());

        $sender = User::factory()->create(['role' => 'collaborator']);
        $recipient = User::factory()->create(['role' => 'collaborator']);
        $outsider = User::factory()->create(['role' => 'admin']);
        $conversation = Conversation::query()->create([
            'user_one_id' => min($sender->id, $recipient->id),
            'user_two_id' => max($sender->id, $recipient->id),
        ]);

        $this->actingAs($sender)->post(route('messages.store', $conversation), [
            'body' => 'Bravo 🏃‍♂️ ❤️😂',
        ])->assertRedirect();
        $textMessage = Message::query()->firstOrFail();
        $this->assertSame('Bravo 🏃‍♂️ ❤️😂', $textMessage->body);

        $this->actingAs($sender)->post(route('messages.store', $conversation), [
            'type' => 'sticker',
            'sticker_key' => 'runner',
        ])->assertRedirect();
        $stickerMessage = Message::query()->where('type', 'sticker')->firstOrFail();
        $this->assertSame('runner', $stickerMessage->sticker_key);

        $this->actingAs($recipient)->post(route('messages.reactions.toggle', $textMessage), ['emoji' => '🏃‍♀️'])
            ->assertRedirect();
        $this->actingAs($recipient)->post(route('messages.reactions.toggle', $textMessage), ['emoji' => '❤️'])
            ->assertRedirect();
        $this->assertDatabaseCount('message_reactions', 2);

        $this->actingAs($sender)->get(route('messages.index', ['conversation' => $conversation->id]))
            ->assertInertia(fn (Assert $page) => $page->has('messages', 2)
                ->where('messages.0.body', 'Bravo 🏃‍♂️ ❤️😂')
                ->where('messages.0.reactions.0.count', 1)
                ->where('messages.0.reactions.1.count', 1)
                ->where('messages.1.type', 'sticker')
                ->where('messages.1.sticker_key', 'runner'));

        $this->actingAs($recipient)->get(route('messages.updates', [
            'conversation' => $conversation->id,
            'after_id' => $stickerMessage->id,
        ]))->assertOk()->assertJsonPath('reaction_states.0.id', $stickerMessage->id);
        $this->actingAs($outsider)->post(route('messages.reactions.toggle', $textMessage), ['emoji' => '👍'])
            ->assertNotFound();
        $this->actingAs($recipient)->post(route('messages.reactions.toggle', $textMessage), ['emoji' => '🤔'])
            ->assertSessionHasErrors('emoji');
    }

    public function test_conversation_history_loads_older_messages_in_private_batches(): void
    {
        $participant = User::factory()->create(['role' => 'collaborator']);
        $otherParticipant = User::factory()->create(['role' => 'admin']);
        $outsider = User::factory()->create(['role' => 'collaborator']);
        $conversation = Conversation::query()->create([
            'user_one_id' => min($participant->id, $otherParticipant->id),
            'user_two_id' => max($participant->id, $otherParticipant->id),
        ]);

        foreach (range(1, 160) as $number) {
            $conversation->messages()->create([
                'sender_id' => $number % 2 === 0 ? $participant->id : $otherParticipant->id,
                'body' => "Message {$number}",
            ]);
        }
        $storedMessages = $conversation->messages()->orderBy('id')->get();
        $firstDisplayed = $storedMessages[60];

        $this->actingAs($participant)->get(route('messages.index', ['conversation' => $conversation->id]))
            ->assertInertia(fn (Assert $page) => $page->has('messages', 100)
                ->where('messages.0.body', 'Message 61')
                ->where('messages.99.body', 'Message 160')
                ->where('hasOlderMessages', true));

        $this->actingAs($participant)->get(route('messages.older', $conversation).'?before_id='.$firstDisplayed->id)
            ->assertOk()->assertJsonCount(50, 'messages')
            ->assertJsonPath('messages.0.body', 'Message 11')
            ->assertJsonPath('messages.49.body', 'Message 60')
            ->assertJsonPath('has_more', true);

        $this->actingAs($participant)->get(route('messages.older', $conversation).'?before_id='.$storedMessages[10]->id)
            ->assertOk()->assertJsonCount(10, 'messages')
            ->assertJsonPath('messages.0.body', 'Message 1')
            ->assertJsonPath('has_more', false);
        $this->actingAs($outsider)->get(route('messages.older', $conversation).'?before_id='.$firstDisplayed->id)->assertNotFound();
    }
}
