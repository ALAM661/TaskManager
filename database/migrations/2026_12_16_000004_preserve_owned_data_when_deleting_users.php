<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->string('owner_name')->nullable()->after('user_id');
        });
        Schema::table('tasks', function (Blueprint $table) {
            $table->string('owner_name')->nullable()->after('user_id');
        });

        foreach (['projects', 'tasks'] as $tableName) {
            DB::table($tableName)->whereNotNull('user_id')->orderBy('id')->chunkById(500, function ($rows) use ($tableName) {
                $names = DB::table('users')->whereIn('id', $rows->pluck('user_id')->unique())->pluck('name', 'id');

                foreach ($rows as $row) {
                    if (isset($names[$row->user_id])) {
                        DB::table($tableName)->where('id', $row->id)->update(['owner_name' => $names[$row->user_id]]);
                    }
                }
            });
        }

        Schema::table('projects', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
            $table->unsignedBigInteger('user_id')->nullable()->change();
        });
        Schema::table('projects', function (Blueprint $table) {
            $table->foreign('user_id')->references('id')->on('users')->nullOnDelete();
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
            $table->unsignedBigInteger('user_id')->nullable()->change();
        });
        Schema::table('tasks', function (Blueprint $table) {
            $table->foreign('user_id')->references('id')->on('users')->nullOnDelete();
        });

        $previouslyDeletedUserIds = DB::table('users')->whereNotNull('deleted_at')->pluck('id');
        if ($previouslyDeletedUserIds->isNotEmpty()) {
            DB::table('projects')->whereIn('user_id', $previouslyDeletedUserIds)->update(['user_id' => null]);
            DB::table('tasks')->whereIn('user_id', $previouslyDeletedUserIds)->update(['user_id' => null]);
            DB::table('users')->whereIn('id', $previouslyDeletedUserIds)->delete();
        }
    }

    public function down(): void
    {
        abort(500, 'This migration removes previous soft-deleted accounts and cannot be rolled back safely.');
    }
};
