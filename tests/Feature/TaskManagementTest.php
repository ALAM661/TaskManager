<?php

namespace Tests\Feature;

use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TaskManagementTest extends TestCase
{
    use RefreshDatabase;

    public function test_collaborators_can_manage_and_still_view_completed_tasks(): void
    {
        $owner = User::factory()->create(['role' => 'collaborator']);
        $otherUser = User::factory()->create(['role' => 'collaborator']);
        $project = $owner->projects()->create(['name' => 'Mon projet']);
        $foreignProject = $otherUser->projects()->create(['name' => 'Projet privé']);
        $otherTask = $otherUser->tasks()->create(['title' => 'Privée', 'status' => 'todo', 'priority' => 'normal']);

        $this->actingAs($owner)
            ->post(route('tasks.store'), [
                'title' => 'Tâche terminée',
                'description' => 'Toujours consultable',
                'status' => 'done',
                'priority' => 'high',
                'due_date' => now()->addDay()->toDateString(),
                'project_id' => $project->id,
            ])
            ->assertRedirect();

        $completed = Task::where('title', 'Tâche terminée')->firstOrFail();
        $this->assertSame($owner->id, $completed->user_id);
        $this->assertNotNull($completed->completed_at);

        $this->actingAs($owner)->get(route('tasks.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('Tasks/Index')
                ->has('tasks', 1)
                ->where('tasks.0.title', 'Tâche terminée')
                ->where('tasks.0.status', 'done'));

        $this->actingAs($owner)->patch(route('tasks.update', $completed), [
            'title' => 'Tâche terminée modifiée',
            'description' => null,
            'status' => 'done',
            'priority' => 'urgent',
            'due_date' => null,
            'project_id' => null,
        ])->assertRedirect();
        $this->assertDatabaseHas('tasks', ['id' => $completed->id, 'title' => 'Tâche terminée modifiée']);
        $this->actingAs($owner)->patch(route('tasks.status', $completed), ['status' => 'todo'])->assertRedirect();
        $this->assertDatabaseHas('tasks', ['id' => $completed->id, 'status' => 'todo']);

        $this->actingAs($owner)->patch(route('tasks.update', $otherTask), [
            'title' => 'Accès interdit', 'status' => 'todo', 'priority' => 'normal',
        ])->assertForbidden();
        $this->actingAs($owner)->post(route('tasks.store'), [
            'title' => 'Projet inaccessible', 'status' => 'todo', 'priority' => 'normal', 'project_id' => $foreignProject->id,
        ])->assertSessionHasErrors('project_id');
        $this->actingAs($owner)->patch(route('projects.update', $foreignProject), ['name' => 'Intrusion'])
            ->assertForbidden();

        $this->actingAs($owner)->delete(route('tasks.destroy', $completed))->assertRedirect();
        $this->assertDatabaseHas('tasks', ['id' => $completed->id]);
        $this->assertNotNull($completed->fresh()->deleted_at);
        $this->assertDatabaseHas('tasks', ['id' => $completed->id, 'status' => 'todo']);
        $this->actingAs($owner)->get(route('tasks.index'))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 0));
        $this->actingAs($owner)->get(route('history.index'))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 1)->has('tasks.0.deleted_at'));
    }

    public function test_admin_can_consult_all_tasks_and_manage_users(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $collaborator = User::factory()->create(['role' => 'collaborator']);
        $collaborator->tasks()->create(['title' => 'Tâche équipe', 'status' => 'in_progress', 'priority' => 'normal']);

        $this->actingAs($admin)->get(route('tasks.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('Tasks/Index')
                ->has('tasks', 0)
                ->where('isAdmin', true));

        $this->actingAs($admin)->get(route('tasks.index', ['user_id' => $collaborator->id]))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 0));

        $this->actingAs($admin)->get(route('admin.collaborators.index'))
            ->assertInertia(fn (Assert $page) => $page->component('Admin/Collaborators/Index')
                ->where('stats.collaborators', 1)
                ->where('matchingCollaboratorIds.0', $collaborator->id));

        $this->actingAs($admin)->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard')
                ->where('stats.total', 1)
                ->where('stats.in_progress', 1));

        $this->actingAs($admin)->get(route('admin.users.index'))
            ->assertInertia(fn (Assert $page) => $page->component('Admin/Users')->has('users', 2));
        $this->actingAs($collaborator)->get(route('admin.users.index'))->assertForbidden();
    }

    public function test_registration_always_creates_a_collaborator_even_if_role_is_submitted(): void
    {
        $this->post(route('register'), [
            'name' => 'Nouveau compte',
            'email' => 'nouveau@example.test',
            'password' => 'StrongPassword123',
            'password_confirmation' => 'StrongPassword123',
            'role' => 'admin',
        ])->assertRedirect(route('dashboard'));

        $this->assertDatabaseHas('users', [
            'email' => 'nouveau@example.test',
            'role' => 'collaborator',
        ]);
    }

    public function test_admin_can_create_and_deactivate_a_collaborator_account(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);

        $this->actingAs($admin)->post(route('admin.users.store'), [
            'first_name' => 'Amine',
            'last_name' => 'Carrez',
            'email' => 'amine@example.test',
            'password' => 'Temporary123!',
            'role' => 'collaborator',
        ])->assertRedirect();

        $collaborator = User::where('email', 'amine@example.test')->firstOrFail();
        $this->assertSame('Amine Carrez', $collaborator->name);
        $this->assertTrue($collaborator->is_active);
        $this->assertSame(0, $collaborator->projects()->count());
        $this->assertSame(0, $collaborator->tasks()->count());
        $this->actingAs($admin)->get(route('admin.collaborators.index'))
            ->assertInertia(fn (Assert $page) => $page->has('collaborators', 1)
                ->where('collaborators.0.name', $collaborator->name)
                ->where('collaborators.0.todo_tasks_count', 0)
                ->where('collaborators.0.in_progress_tasks_count', 0)
                ->where('collaborators.0.completed_tasks_count', 0));
        $this->actingAs($collaborator)->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('hasProjects', false)->where('stats.total', 0));

        $this->actingAs($collaborator)->post(route('projects.store'), [
            'name' => 'Mon premier projet',
            'start_date' => now()->toDateString(),
        ])->assertRedirect();
        $this->actingAs($collaborator)->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('hasProjects', true));

        $this->actingAs($admin)->patch(route('admin.users.status', $collaborator), [
            'is_active' => false,
        ])->assertRedirect();

        $this->assertDatabaseHas('users', ['id' => $collaborator->id, 'is_active' => false]);

        $this->post(route('logout'));
        $this->post(route('login'), [
            'email' => 'amine@example.test',
            'password' => 'Temporary123!',
        ])->assertSessionHasErrors('email');
    }

    public function test_a_deactivated_user_session_is_ended(): void
    {
        $user = User::factory()->create(['role' => 'collaborator', 'is_active' => false]);

        $this->actingAs($user)->get(route('dashboard'))
            ->assertRedirect(route('login'))
            ->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    public function test_project_task_sections_and_history_are_private_and_tasks_can_be_restored(): void
    {
        $owner = User::factory()->create(['role' => 'collaborator']);
        $other = User::factory()->create(['role' => 'collaborator']);
        $project = $owner->projects()->create(['name' => 'Projet privé']);
        $foreignProject = $other->projects()->create(['name' => 'Autre projet']);
        $completed = $owner->tasks()->create([
            'title' => 'Travail réalisé', 'description' => 'Livraison finalisée', 'status' => 'done',
            'priority' => 'normal', 'project_id' => $project->id, 'completed_at' => now(),
        ]);
        $deleted = $owner->tasks()->create([
            'title' => 'À reprendre', 'status' => 'todo', 'priority' => 'normal', 'project_id' => $project->id,
        ]);
        $deleted->delete();
        $foreignTask = $other->tasks()->create([
            'title' => 'Tâche privée', 'status' => 'done', 'priority' => 'normal', 'project_id' => $foreignProject->id,
            'completed_at' => now(),
        ]);
        $foreignTask->delete();

        $this->actingAs($owner)->get(route('projects.show', $project))
            ->assertInertia(fn (Assert $page) => $page->component('Projects/Show')
                ->has('completedTasks.data', 1)->where('stats.total', 1)->where('stats.completed', 1));
        $this->actingAs($owner)->get(route('projects.show', $foreignProject))->assertForbidden();
        $this->actingAs($owner)->get(route('history.index'))
            ->assertInertia(fn (Assert $page) => $page->component('History/Index')->has('tasks', 2)
                ->where('tasks.0.user_id', $owner->id));
        $this->actingAs($owner)->patch(route('tasks.restore', $foreignTask->id))->assertForbidden();
        $this->actingAs($owner)->patch(route('tasks.restore', $deleted->id))->assertRedirect();
        $this->assertDatabaseHas('tasks', ['id' => $deleted->id, 'deleted_at' => null]);
        $this->actingAs($owner)->get(route('history.index'))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 1)->where('tasks.0.title', 'Travail réalisé'));
    }

    public function test_admin_projects_are_shared_for_visibility_and_collaborators_can_add_personal_tasks(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $collaborator = User::factory()->create(['role' => 'collaborator']);
        $otherCollaborator = User::factory()->create(['role' => 'collaborator']);
        $adminProject = $admin->projects()->create(['name' => 'Projet administrateur']);
        $personalProject = $collaborator->projects()->create(['name' => 'Projet personnel']);
        $privateProject = $otherCollaborator->projects()->create(['name' => 'Projet privé']);
        $otherCollaborator->tasks()->create([
            'title' => 'Tâche privée dans le projet admin',
            'status' => 'todo',
            'priority' => 'normal',
            'project_id' => $adminProject->id,
        ]);

        $this->actingAs($collaborator)->get(route('projects.index'))
            ->assertInertia(fn (Assert $page) => $page->has('projects', 2)
                ->where('projects.0.id', $adminProject->id)
                ->where('projects.0.tasks_count', 0)
                ->where('projects.1.id', $personalProject->id));
        $this->actingAs($otherCollaborator)->get(route('projects.index'))
            ->assertInertia(fn (Assert $page) => $page->has('projects', 2)
                ->where('projects.0.id', $adminProject->id)
                ->where('projects.0.tasks_count', 1)
                ->where('projects.1.id', $privateProject->id));

        $this->actingAs($collaborator)->get(route('tasks.index'))
            ->assertInertia(fn (Assert $page) => $page->has('projects', 2)
                ->where('projects.0.id', $adminProject->id)
                ->where('projects.1.id', $personalProject->id));
        $this->actingAs($collaborator)->post(route('tasks.store'), [
            'title' => 'Tâche dans le projet admin',
            'status' => 'todo',
            'priority' => 'normal',
            'project_id' => $adminProject->id,
        ])->assertRedirect();

        $collaboratorTask = Task::where('title', 'Tâche dans le projet admin')->firstOrFail();
        $this->assertSame($collaborator->id, $collaboratorTask->user_id);
        $this->actingAs($collaborator)->get(route('projects.show', $adminProject))
            ->assertInertia(fn (Assert $page) => $page->has('upcomingTasks.data', 1)
                ->where('upcomingTasks.data.0.id', $collaboratorTask->id)
                ->where('stats.total', 1));
        $this->actingAs($collaborator)->get(route('projects.show', $privateProject))->assertForbidden();
        $this->actingAs($collaborator)->patch(route('projects.update', $adminProject), ['name' => 'Modification refusée'])
            ->assertForbidden();
        $this->actingAs($collaborator)->post(route('tasks.store'), [
            'title' => 'Tâche dans le projet privé',
            'status' => 'todo',
            'priority' => 'normal',
            'project_id' => $privateProject->id,
        ])->assertSessionHasErrors('project_id');

        $this->actingAs($collaborator)->get(route('history.index'))
            ->assertInertia(fn (Assert $page) => $page->has('projects', 2));
    }

    public function test_admin_can_filter_history_and_restore_a_collaborators_deleted_task(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $collaborator = User::factory()->create(['role' => 'collaborator']);
        $project = $collaborator->projects()->create(['name' => 'Projet suivi']);
        $task = $collaborator->tasks()->create([
            'title' => 'Archive équipe', 'status' => 'todo', 'priority' => 'normal', 'project_id' => $project->id,
        ]);
        $task->delete();

        $this->actingAs($admin)->get(route('history.index', [
            'user_id' => $collaborator->id,
            'project_id' => $project->id,
            'date_from' => now()->toDateString(),
            'date_to' => now()->toDateString(),
        ]))->assertInertia(fn (Assert $page) => $page->component('History/Index')->has('tasks', 1)
            ->where('tasks.0.user.name', $collaborator->name)
            ->where('tasks.0.project.name', $project->name)
            ->where('isAdmin', true));

        $this->actingAs($admin)->patch(route('tasks.restore', $task->id))->assertRedirect();
        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'deleted_at' => null]);
    }

    public function test_admin_can_review_collaborator_spaces_filter_activity_and_cannot_cross_scope_project_filters(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $collaborator = User::factory()->create(['role' => 'collaborator', 'name' => 'Ana Martin']);
        $other = User::factory()->create(['role' => 'collaborator', 'name' => 'Zoé Bernard']);
        $project = $collaborator->projects()->create(['name' => 'Projet de Nora']);
        $foreignProject = $other->projects()->create(['name' => 'Projet de Samir']);

        $collaborator->tasks()->create([
            'title' => 'À faire aujourd’hui', 'status' => 'todo', 'priority' => 'normal',
            'project_id' => $project->id, 'due_date' => now()->toDateString(),
        ]);
        $collaborator->tasks()->create([
            'title' => 'À faire demain', 'status' => 'in_progress', 'priority' => 'normal',
            'project_id' => $project->id, 'due_date' => now()->addDay()->toDateString(),
        ]);
        $collaborator->tasks()->create([
            'title' => 'Travail livré', 'status' => 'done', 'priority' => 'high',
            'project_id' => $project->id, 'due_date' => now()->toDateString(), 'completed_at' => now(),
        ]);
        $deleted = $collaborator->tasks()->create([
            'title' => 'Tâche supprimée', 'status' => 'todo', 'priority' => 'normal',
            'project_id' => $project->id, 'due_date' => now()->toDateString(),
        ]);
        $deleted->delete();
        $other->tasks()->create([
            'title' => 'Donnée d’un autre collaborateur', 'status' => 'todo', 'priority' => 'normal',
            'project_id' => $foreignProject->id,
        ]);

        $this->actingAs($admin)->get(route('admin.collaborators.index', [
            'user_id' => $collaborator->id,
            'project_id' => $project->id,
            'status' => 'deleted',
            'date_from' => now()->toDateString(),
            'date_to' => now()->toDateString(),
        ]))->assertInertia(fn (Assert $page) => $page->component('Admin/Collaborators/Index')
            ->where('stats.collaborators', 2)
            ->where('matchingCollaboratorIds.0', $collaborator->id)
            ->where('collaborators.0.name', $collaborator->name)
            ->where('collaborators.0.tasks_count', 3)
            ->where('collaborators.0.todo_tasks_count', 1)
            ->where('collaborators.0.in_progress_tasks_count', 1)
            ->where('collaborators.0.completed_tasks_count', 1));

        $this->actingAs($admin)->get(route('admin.collaborators.show', $collaborator))
            ->assertInertia(fn (Assert $page) => $page->component('Admin/Collaborators/Show')
                ->where('collaborator.id', $collaborator->id)
                ->where('stats.projects', 1)
                ->where('stats.active_tasks', 3)
                ->where('stats.today', 1)
                ->where('stats.upcoming', 1)
                ->where('stats.completed', 1)
                ->where('stats.deleted', 1)
                ->has('projects', 1)
                ->has('tasks', 4));

        $this->actingAs($admin)->get(route('admin.collaborators.show', [
            'user' => $collaborator->id,
            'project_id' => $foreignProject->id,
        ]))->assertSessionHasErrors('project_id');

        $this->actingAs($collaborator)->get(route('admin.collaborators.index'))->assertForbidden();
        $this->actingAs($collaborator)->get(route('admin.collaborators.show', $other))->assertForbidden();
    }

    public function test_projects_save_start_and_due_dates_and_reject_a_deadline_before_the_start(): void
    {
        $collaborator = User::factory()->create(['role' => 'collaborator']);
        $startDate = now()->toDateString();
        $dueDate = now()->addDays(8)->toDateString();

        $this->actingAs($collaborator)->post(route('projects.store'), [
            'name' => 'Projet daté',
            'description' => 'Dates persistées',
            'start_date' => $startDate,
            'due_date' => $dueDate,
        ])->assertRedirect();

        $project = $collaborator->projects()->where('name', 'Projet daté')->firstOrFail();
        $this->assertSame($startDate, $project->start_date->toDateString());
        $this->assertSame($dueDate, $project->due_date->toDateString());

        $this->actingAs($collaborator)->post(route('projects.store'), [
            'name' => 'Dates incohérentes',
            'start_date' => $dueDate,
            'due_date' => $startDate,
        ])->assertSessionHasErrors('due_date');

        $this->actingAs($collaborator)->patch(route('projects.update', $project), [
            'name' => 'Projet modifié',
            'description' => 'Dates égales autorisées',
            'start_date' => $dueDate,
            'due_date' => $dueDate,
        ])->assertRedirect();
        $project->refresh();
        $this->assertSame($dueDate, $project->start_date->toDateString());
        $this->assertSame($dueDate, $project->due_date->toDateString());

        $this->actingAs($collaborator)->get(route('projects.index'))
            ->assertInertia(fn (Assert $page) => $page->has('projects.0.start_date')->has('projects.0.due_date'));
        $this->actingAs($collaborator)->get(route('projects.show', $project))
            ->assertInertia(fn (Assert $page) => $page->has('project.start_date')->has('project.due_date'));
    }

    public function test_project_task_sections_paginate_independently_while_stats_remain_global(): void
    {
        $collaborator = User::factory()->create(['role' => 'collaborator']);
        $project = $collaborator->projects()->create(['name' => 'Projet avec pagination']);

        foreach (range(1, 6) as $number) {
            $collaborator->tasks()->create([
                'title' => "Aujourd’hui {$number}",
                'status' => 'todo',
                'priority' => 'normal',
                'project_id' => $project->id,
                'due_date' => now()->toDateString(),
            ]);
        }
        foreach (range(1, 7) as $number) {
            $collaborator->tasks()->create([
                'title' => "À venir {$number}",
                'status' => 'in_progress',
                'priority' => 'normal',
                'project_id' => $project->id,
                'due_date' => now()->addDay()->toDateString(),
            ]);
        }
        foreach (range(1, 8) as $number) {
            $collaborator->tasks()->create([
                'title' => "Réalisée {$number}",
                'status' => 'done',
                'priority' => 'normal',
                'project_id' => $project->id,
                'completed_at' => now(),
            ]);
        }

        $this->actingAs($collaborator)->get(route('projects.show', [
            'project' => $project->id,
            'page_today' => 2,
            'page_upcoming' => 1,
            'page_completed' => 2,
        ]))->assertInertia(fn (Assert $page) => $page->component('Projects/Show')
            ->has('todayTasks.data', 1)
            ->where('todayTasks.current_page', 2)
            ->where('todayTasks.total', 6)
            ->has('upcomingTasks.data', 5)
            ->where('upcomingTasks.current_page', 1)
            ->where('upcomingTasks.total', 7)
            ->has('completedTasks.data', 3)
            ->where('completedTasks.current_page', 2)
            ->where('completedTasks.total', 8)
            ->where('stats.total', 21)
            ->where('stats.active', 13)
            ->where('stats.completed', 8)
            ->where('stats.progress', 38));
    }

    public function test_completing_a_task_records_the_realization_date_and_reopening_clears_it(): void
    {
        $collaborator = User::factory()->create(['role' => 'collaborator']);
        $task = $collaborator->tasks()->create([
            'title' => 'Tâche à terminer',
            'status' => 'todo',
            'priority' => 'normal',
        ]);

        $this->actingAs($collaborator)->patch(route('tasks.status', $task), ['status' => 'done'])->assertRedirect();
        $task->refresh();
        $this->assertSame('done', $task->status);
        $this->assertNotNull($task->completed_at);

        $this->actingAs($collaborator)->get(route('history.index'))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 1)->where('tasks.0.id', $task->id));
        $this->actingAs($collaborator)->get(route('dashboard'))
            ->assertInertia(fn (Assert $page) => $page->where('stats.done', 1));

        $this->actingAs($collaborator)->patch(route('tasks.status', $task), ['status' => 'todo'])->assertRedirect();
        $task->refresh();
        $this->assertSame('todo', $task->status);
        $this->assertNull($task->completed_at);
        $this->actingAs($collaborator)->get(route('history.index'))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 0));
    }

    public function test_admin_tasks_page_is_personal_while_collaborator_overview_remains_global(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $collaborator = User::factory()->create(['role' => 'collaborator']);
        $adminProject = $admin->projects()->create(['name' => 'Projet personnel admin']);
        $collaboratorProject = $collaborator->projects()->create(['name' => 'Projet collaborateur']);
        $personalTask = $admin->tasks()->create([
            'title' => 'Tâche personnelle admin', 'status' => 'todo', 'priority' => 'normal', 'project_id' => $adminProject->id,
        ]);
        $teamTask = $collaborator->tasks()->create([
            'title' => 'Tâche équipe', 'status' => 'todo', 'priority' => 'normal', 'project_id' => $collaboratorProject->id,
        ]);

        $this->actingAs($admin)->get(route('tasks.index'))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 1)
                ->where('tasks.0.id', $personalTask->id)
                ->has('projects', 1)
                ->where('projects.0.id', $adminProject->id)
                ->where('tasks.0.user_id', $admin->id));
        $this->actingAs($admin)->get(route('tasks.index', ['scope' => 'all']))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 1)->where('tasks.0.id', $personalTask->id));

        $this->actingAs($admin)->get(route('admin.collaborators.index'))
            ->assertInertia(fn (Assert $page) => $page->where('matchingCollaboratorIds.0', $collaborator->id));

        $this->actingAs($admin)->patch(route('tasks.status', $personalTask), ['status' => 'done'])->assertRedirect();
        $this->assertNotNull($personalTask->fresh()->completed_at);
        $this->actingAs($admin)->patch(route('tasks.status', $teamTask), ['status' => 'done'])->assertForbidden();
        $this->actingAs($admin)->delete(route('tasks.destroy', $teamTask))->assertForbidden();

        $this->actingAs($admin)->get(route('history.index', ['user_id' => $admin->id]))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 1)->where('tasks.0.user_id', $admin->id));
        $this->actingAs($admin)->get(route('tasks.index', ['user_id' => $collaborator->id]))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 1)->where('tasks.0.id', $personalTask->id));
        $this->actingAs($collaborator)->get(route('tasks.index', ['scope' => 'all']))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 1)->where('tasks.0.id', $teamTask->id));
    }

    public function test_task_pages_contain_five_items_and_preserve_filters_and_view_for_both_roles(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $collaborator = User::factory()->create(['role' => 'collaborator']);

        foreach (range(1, 12) as $number) {
            $admin->tasks()->create([
                'title' => "Tâche admin {$number}",
                'status' => 'todo',
                'priority' => 'normal',
            ]);
            $collaborator->tasks()->create([
                'title' => "Tâche collaborateur {$number}",
                'status' => 'todo',
                'priority' => 'normal',
            ]);
        }

        foreach ([$admin, $collaborator] as $user) {
            $this->actingAs($user)->get(route('tasks.index', [
                'page' => 1,
                'status' => 'todo',
                'view' => 'kanban',
            ]))->assertInertia(fn (Assert $page) => $page
                ->has('tasks', 5)
                ->where('pagination.current_page', 1)
                ->where('pagination.last_page', 3)
                ->where('pagination.total', 12)
                ->where('filters.status', 'todo')
                ->where('filters.view', 'kanban'));

            $this->actingAs($user)->get(route('tasks.index', [
                'page' => 2,
                'status' => 'todo',
                'view' => 'kanban',
            ]))->assertInertia(fn (Assert $page) => $page
                ->has('tasks', 5)
                ->where('pagination.current_page', 2)
                ->where('pagination.total', 12)
                ->where('filters.status', 'todo')
                ->where('filters.view', 'kanban'));

            $this->actingAs($user)->get(route('tasks.index', [
                'page' => 3,
                'status' => 'todo',
                'view' => 'kanban',
            ]))->assertInertia(fn (Assert $page) => $page
                ->has('tasks', 2)
                ->where('pagination.current_page', 3)
                ->where('pagination.total', 12)
                ->where('filters.status', 'todo')
                ->where('filters.view', 'kanban'));
        }
    }

    public function test_admin_permanently_deletes_accounts_without_losing_projects_tasks_or_history(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $collaborator = User::factory()->create(['role' => 'collaborator']);
        $project = $collaborator->projects()->create(['name' => 'Projet conservé']);
        $task = $collaborator->tasks()->create([
            'title' => 'Travail conservé', 'status' => 'done', 'priority' => 'normal',
            'project_id' => $project->id, 'completed_at' => now(),
        ]);

        $this->actingAs($admin)->delete(route('admin.users.destroy', $admin))->assertStatus(422);
        $this->assertFalse($admin->fresh()->trashed());

        $this->actingAs($admin)->delete(route('admin.users.destroy', $collaborator))->assertRedirect();
        $this->assertDatabaseMissing('users', ['id' => $collaborator->id]);
        $this->assertDatabaseHas('projects', ['id' => $project->id, 'user_id' => null, 'owner_name' => $collaborator->name]);
        $this->assertDatabaseHas('tasks', ['id' => $task->id, 'user_id' => null, 'owner_name' => $collaborator->name]);

        $this->actingAs($admin)->get(route('admin.users.index'))
            ->assertInertia(fn (Assert $page) => $page->has('users', 1));
        $this->actingAs($admin)->get(route('admin.collaborators.index'))
            ->assertInertia(fn (Assert $page) => $page->has('collaborators', 0)
                ->where('stats.projects', 1)
                ->where('stats.completed_tasks', 1));
        $this->actingAs($admin)->get(route('admin.collaborators.show', $collaborator))->assertNotFound();
        $this->actingAs($admin)->get(route('history.index'))
            ->assertInertia(fn (Assert $page) => $page->has('tasks', 1)->where('tasks.0.owner_name', $collaborator->name));

        $this->post(route('logout'));
        $this->post(route('login'), ['email' => $collaborator->email, 'password' => 'password'])
            ->assertSessionHasErrors('email');
    }
}
