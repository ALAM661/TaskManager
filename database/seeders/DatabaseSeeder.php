<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $admin = User::updateOrCreate(
            ['email' => env('ADMIN_EMAIL', 'admin@carrez.local')],
            [
                'name' => env('ADMIN_NAME', 'Rajae EL Mimouni'),
                'password' => Hash::make(env('ADMIN_PASSWORD', 'ChangeMe123!')),
                'role' => 'admin',
                'email_verified_at' => now(),
            ],
        );

        $project = $admin->projects()->firstOrCreate(
            ['name' => 'Projet de démonstration'],
            ['description' => 'Projet exemple pour découvrir Carrez Task Manager.'],
        );

        foreach ([
            ['Préparer le lancement', 'todo', 'high'],
            ['Vérifier le tableau de bord', 'in_progress', 'normal'],
            ['Créer le premier projet', 'done', 'low'],
        ] as [$title, $status, $priority]) {
            $admin->tasks()->firstOrCreate(
                ['project_id' => $project->id, 'title' => $title],
                ['status' => $status, 'priority' => $priority],
            );
        }
    }
}
