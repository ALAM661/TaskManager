<?php

namespace App\Http\Controllers;

use App\Models\Task;
use App\Models\TaskDeadlineNotification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskDeadlineNotificationController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $today = now()->toDateString();
        $tomorrow = now()->addDay()->toDateString();

        $eligibleTasks = Task::query()
            ->whereNotNull('due_date')
            ->whereDate('due_date', '<=', $tomorrow)
            ->where('status', '<>', 'done')
            ->when(! $user->isAdmin(), fn ($query) => $query->where('user_id', $user->id));

        TaskDeadlineNotification::query()
            ->where('user_id', $user->id)
            ->whereNotIn('task_id', (clone $eligibleTasks)->select('id'))
            ->delete();

        $now = now();
        $eligibleTasks->select('id')->orderBy('id')->chunk(500, function ($tasks) use ($user, $now) {
            $notifications = $tasks->map(fn (Task $task) => [
                'user_id' => $user->id,
                'task_id' => $task->id,
                'created_at' => $now,
                'updated_at' => $now,
            ])->all();

            TaskDeadlineNotification::query()->insertOrIgnore($notifications);
        });

        $notifications = TaskDeadlineNotification::query()
            ->where('user_id', $user->id)
            ->with(['task.project:id,name'])
            ->whereHas('task', fn ($query) => $query
                ->whereNotNull('due_date')
                ->whereDate('due_date', '<=', $tomorrow)
                ->where('status', '<>', 'done'))
            ->get()
            ->map(function (TaskDeadlineNotification $notification) use ($today) {
                $task = $notification->task;
                $dueDate = $task->due_date->toDateString();
                $severity = $dueDate < $today ? 'overdue' : ($dueDate === $today ? 'today' : 'tomorrow');

                return [
                    'id' => $notification->id,
                    'task_id' => $task->id,
                    'title' => $task->title,
                    'project' => $task->project?->name,
                    'due_date' => $dueDate,
                    'severity' => $severity,
                    'read_at' => $notification->read_at?->toISOString(),
                ];
            })
            ->sortBy(fn (array $notification) => $notification['due_date'])
            ->values();

        return response()->json([
            'notifications' => $notifications,
            'unread_count' => $notifications->whereNull('read_at')->count(),
        ]);
    }

    public function markRead(Request $request, int $notification): JsonResponse
    {
        $item = TaskDeadlineNotification::query()
            ->where('user_id', $request->user()->id)
            ->findOrFail($notification);

        if ($item->read_at === null) {
            $item->update(['read_at' => now()]);
        }

        return response()->json(['success' => true]);
    }

    public function markAllRead(Request $request): JsonResponse
    {
        TaskDeadlineNotification::query()
            ->where('user_id', $request->user()->id)
            ->whereNull('read_at')
            ->update(['read_at' => now()]);

        return response()->json(['success' => true]);
    }
}
