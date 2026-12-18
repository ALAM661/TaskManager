<?php

namespace Tests\Feature;

use App\Models\TaskDeadlineNotification;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class TaskDeadlineNotificationsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Carbon::setTestNow('2026-12-18 10:00:00');
    }

    protected function tearDown(): void
    {
        Carbon::setTestNow();
        parent::tearDown();
    }

    public function test_collaborators_receive_only_their_current_deadline_notifications_without_duplicates(): void
    {
        $collaborator = User::factory()->create(['role' => 'collaborator']);
        $otherCollaborator = User::factory()->create(['role' => 'collaborator']);
        $project = $collaborator->projects()->create(['name' => 'Projet urgent']);

        $overdue = $collaborator->tasks()->create([
            'title' => 'En retard', 'status' => 'todo', 'priority' => 'normal',
            'project_id' => $project->id, 'due_date' => '2026-12-17',
        ]);
        $today = $collaborator->tasks()->create([
            'title' => 'À faire aujourd’hui', 'status' => 'in_progress', 'priority' => 'normal', 'due_date' => '2026-12-18',
        ]);
        $tomorrow = $collaborator->tasks()->create([
            'title' => 'À faire demain', 'status' => 'todo', 'priority' => 'normal', 'due_date' => '2026-12-19',
        ]);
        $collaborator->tasks()->create([
            'title' => 'Plus tard', 'status' => 'todo', 'priority' => 'normal', 'due_date' => '2026-12-20',
        ]);
        $completed = $collaborator->tasks()->create([
            'title' => 'Terminée', 'status' => 'done', 'priority' => 'normal', 'due_date' => '2026-12-18',
        ]);
        $willBeDeleted = $collaborator->tasks()->create([
            'title' => 'À supprimer après notification', 'status' => 'todo', 'priority' => 'normal', 'due_date' => '2026-12-18',
        ]);
        $deleted = $collaborator->tasks()->create([
            'title' => 'Supprimée', 'status' => 'todo', 'priority' => 'normal', 'due_date' => '2026-12-18',
        ]);
        $deleted->delete();
        $otherCollaborator->tasks()->create([
            'title' => 'Tâche privée', 'status' => 'todo', 'priority' => 'normal', 'due_date' => '2026-12-18',
        ]);

        $this->actingAs($collaborator)->getJson(route('task-deadline-notifications.index'))
            ->assertOk()
            ->assertJsonPath('unread_count', 4)
            ->assertJsonCount(4, 'notifications')
            ->assertJsonFragment([
                'task_id' => $overdue->id,
                'title' => 'En retard',
                'project' => 'Projet urgent',
                'due_date' => '2026-12-17',
                'severity' => 'overdue',
            ])
            ->assertJsonFragment(['task_id' => $today->id, 'severity' => 'today'])
            ->assertJsonFragment(['task_id' => $tomorrow->id, 'severity' => 'tomorrow']);

        $this->actingAs($collaborator)->getJson(route('task-deadline-notifications.index'))->assertJsonCount(4, 'notifications');
        $this->assertSame(4, TaskDeadlineNotification::where('user_id', $collaborator->id)->count());

        $notification = TaskDeadlineNotification::where('user_id', $collaborator->id)->where('task_id', $today->id)->firstOrFail();
        $this->actingAs($collaborator)->postJson(route('task-deadline-notifications.read', $notification))->assertOk();
        $this->actingAs($collaborator)->getJson(route('task-deadline-notifications.index'))->assertJsonPath('unread_count', 3);

        $this->actingAs($collaborator)->postJson(route('task-deadline-notifications.read-all'))->assertOk();
        $this->actingAs($collaborator)->getJson(route('task-deadline-notifications.index'))->assertJsonPath('unread_count', 0);

        $this->actingAs($collaborator)->patch(route('tasks.status', $overdue), ['status' => 'done'])->assertRedirect();
        $this->actingAs($collaborator)->getJson(route('task-deadline-notifications.index'))->assertJsonCount(3, 'notifications');
        $this->assertDatabaseMissing('task_deadline_notifications', ['user_id' => $collaborator->id, 'task_id' => $overdue->id]);
        $this->assertDatabaseMissing('task_deadline_notifications', ['user_id' => $collaborator->id, 'task_id' => $completed->id]);

        $willBeDeleted->delete();
        $this->actingAs($collaborator)->getJson(route('task-deadline-notifications.index'))->assertJsonCount(2, 'notifications');
        $this->assertDatabaseMissing('task_deadline_notifications', ['user_id' => $collaborator->id, 'task_id' => $willBeDeleted->id]);
    }

    public function test_administrators_can_follow_team_deadlines_and_open_tasks_read_only(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $collaborator = User::factory()->create(['role' => 'collaborator']);
        $teamTask = $collaborator->tasks()->create([
            'title' => 'Échéance équipe', 'status' => 'todo', 'priority' => 'high', 'due_date' => '2026-12-18',
        ]);
        $adminTask = $admin->tasks()->create([
            'title' => 'Échéance admin', 'status' => 'todo', 'priority' => 'normal', 'due_date' => '2026-12-19',
        ]);

        $this->actingAs($admin)->getJson(route('task-deadline-notifications.index'))
            ->assertOk()->assertJsonCount(2, 'notifications');
        $this->assertDatabaseHas('task_deadline_notifications', ['user_id' => $admin->id, 'task_id' => $teamTask->id]);
        $this->assertDatabaseHas('task_deadline_notifications', ['user_id' => $admin->id, 'task_id' => $adminTask->id]);

        $this->actingAs($admin)->get(route('tasks.index', ['open_task' => $teamTask->id]))
            ->assertOk()->assertInertia(fn ($page) => $page->where('openTask.id', $teamTask->id));
        $this->actingAs($collaborator)->get(route('tasks.index', ['open_task' => $adminTask->id]))->assertForbidden();
        $this->actingAs($collaborator)->getJson(route('task-deadline-notifications.index'))
            ->assertOk()->assertJsonCount(1, 'notifications')->assertJsonPath('notifications.0.task_id', $teamTask->id);
    }

    public function test_notifications_resync_after_a_task_is_created_or_its_deadline_changes(): void
    {
        $collaborator = User::factory()->create(['role' => 'collaborator']);

        $this->actingAs($collaborator)->getJson(route('task-deadline-notifications.index'))
            ->assertOk()->assertJsonCount(0, 'notifications');

        $task = $collaborator->tasks()->create([
            'title' => 'Nouvelle échéance', 'status' => 'in_progress', 'priority' => 'normal', 'due_date' => '2026-12-18',
        ]);

        $this->actingAs($collaborator)->getJson(route('task-deadline-notifications.index'))
            ->assertOk()->assertJsonCount(1, 'notifications')
            ->assertJsonPath('notifications.0.task_id', $task->id)
            ->assertJsonPath('notifications.0.severity', 'today');

        $task->update(['due_date' => '2026-12-19']);
        $this->actingAs($collaborator)->getJson(route('task-deadline-notifications.index'))
            ->assertOk()->assertJsonCount(1, 'notifications')
            ->assertJsonPath('notifications.0.severity', 'tomorrow');

        $task->update(['due_date' => '2026-12-20']);
        $this->actingAs($collaborator)->getJson(route('task-deadline-notifications.index'))
            ->assertOk()->assertJsonCount(0, 'notifications');
        $this->assertDatabaseMissing('task_deadline_notifications', ['user_id' => $collaborator->id, 'task_id' => $task->id]);
    }
}
