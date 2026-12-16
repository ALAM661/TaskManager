<?php

namespace App\Actions;

use App\Models\User;
use Illuminate\Support\Facades\DB;

class DeleteUserAccount
{
    public function handle(User $user): void
    {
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
    }
}
