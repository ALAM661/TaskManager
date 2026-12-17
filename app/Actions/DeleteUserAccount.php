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
        $attachmentPaths = Message::query()->whereIn('conversation_id', $conversationIds)
            ->whereNotNull('attachment_path')->pluck('attachment_path')->all();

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
