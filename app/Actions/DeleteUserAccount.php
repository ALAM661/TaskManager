<?php

namespace App\Actions;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class DeleteUserAccount
{
    public function handle(User $user): void
    {
        $conversationIds = Conversation::query()->forParticipant($user)->pluck('id');
        $groupConversationIds = DB::table('conversation_participants')
            ->join('conversations', 'conversations.id', '=', 'conversation_participants.conversation_id')
            ->where('conversation_participants.user_id', $user->id)
            ->where('conversations.type', Conversation::TYPE_GROUP)
            ->pluck('conversations.id');
        $attachmentPaths = Message::query()->whereNotNull('attachment_path')
            ->where(fn ($messages) => $messages->whereIn('conversation_id', $conversationIds)
                ->orWhere(fn ($groupMessages) => $groupMessages->whereIn('conversation_id', $groupConversationIds)
                    ->where('sender_id', $user->id)))
            ->pluck('attachment_path')->all();

        DB::transaction(function () use ($user) {
            DB::table('projects')->where('user_id', $user->id)->update([
                'owner_name' => $user->name,
                'user_id' => null,
            ]);
            DB::table('tasks')->where('user_id', $user->id)->update([
                'owner_name' => $user->name,
                'user_id' => null,
            ]);
            DB::table('daily_reports')->where('user_id', $user->id)->update([
                'owner_name' => $user->name,
                'user_id' => null,
            ]);

            $user->forceDelete();
        });

        Storage::disk('local')->delete($attachmentPaths);
    }
}
