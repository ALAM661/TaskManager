<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class HistoryController extends Controller
{
    public function index(Request $request): Response
    {
        $isAdmin = $request->user()->isAdmin();
        $projects = Project::query();
        if (! $isAdmin) {
            $projects->visibleTo($request->user());
        }

        $filters = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date_from'],
            'user_id' => [$isAdmin ? 'nullable' : 'prohibited', 'integer', Rule::exists('users', 'id')],
            'project_id' => [
                'nullable', 'integer',
                Rule::exists('projects', 'id')->where(fn ($query) => $query
                    ->whereIn('user_id', (clone $projects)->select('user_id'))),
            ],
        ]);

        $tasks = Task::withTrashed()->with(['user:id,name', 'project:id,name'])
            ->where(fn ($query) => $query->where('status', 'done')->orWhereNotNull('deleted_at'));

        if (! $isAdmin) {
            $tasks->where('user_id', $request->user()->id);
        } elseif (! empty($filters['user_id'])) {
            $tasks->where('user_id', $filters['user_id']);
        }

        if (! empty($filters['project_id'])) {
            $tasks->where('project_id', $filters['project_id']);
        }

        if (! empty($filters['date_from']) || ! empty($filters['date_to'])) {
            $from = $filters['date_from'] ?? '0001-01-01';
            $to = $filters['date_to'] ?? '9999-12-31';
            $tasks->where(fn ($query) => $query
                ->where(fn ($events) => $events->whereDate('completed_at', '>=', $from)->whereDate('completed_at', '<=', $to))
                ->orWhere(fn ($events) => $events->whereDate('deleted_at', '>=', $from)->whereDate('deleted_at', '<=', $to)));
        }

        return Inertia::render('History/Index', [
            'tasks' => $tasks->orderByDesc('deleted_at')->orderByDesc('completed_at')->get(),
            'projects' => $projects->orderBy('name')->get(['id', 'name']),
            'users' => $isAdmin ? User::query()->orderBy('name')->get(['id', 'name', 'is_active']) : [],
            'filters' => [
                'date_from' => $filters['date_from'] ?? '',
                'date_to' => $filters['date_to'] ?? '',
                'user_id' => $filters['user_id'] ?? '',
                'project_id' => $filters['project_id'] ?? '',
            ],
            'isAdmin' => $isAdmin,
        ]);
    }

    public function restore(Request $request, Task $task): RedirectResponse
    {
        abort_unless($task->trashed(), 404);
        abort_unless($request->user()->isAdmin() || $task->user_id === $request->user()->id, 403);

        $task->restore();

        return back()->with('success', 'Tâche restaurée.');
    }
}
