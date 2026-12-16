<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::table('users')
            ->where('role', 'admin')
            ->where('name', 'Administrateur Carrez')
            ->update(['name' => 'Rajae EL Mimouni']);
    }

    public function down(): void
    {
        DB::table('users')
            ->where('role', 'admin')
            ->where('name', 'Rajae EL Mimouni')
            ->update(['name' => 'Administrateur Carrez']);
    }
};
