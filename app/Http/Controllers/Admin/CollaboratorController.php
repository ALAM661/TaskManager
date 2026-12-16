<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\DailyReport;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CollaboratorController extends Controller
{
    public function index(Request $request): Response
    {
        $filters = $this->validatedFilters($request, true);
        $collaborators = User::query()->where('role', 'collaborator')
            ->withCount(['projects', 'tasks'])
            ->with(['dailyReports' => fn ($query) => $query
                ->select(['id', 'user_id', 'title', 'report_date', 'original_name', 'created_at'])
                ->orderByDesc('report_date')->orderByDesc('created_at')])
            ->withCount([
                'tasks as todo_tasks_count' => fn ($query) => $query->where('status', 'todo'),
                'tasks as in_progress_tasks_count' => fn ($query) => $query->where('status', 'in_progress'),
                'tasks as completed_tasks_count' => fn ($query) => $query->where('status', 'done'),
            ])
            ->orderBy('name')->get();

        $collaboratorIds = $collaborators->modelKeys();
        $tasks = Task::withTrashed()->with(['user:id,name,email,is_active', 'project:id,name'])
            ->whereIn('user_id', $collaboratorIds);
        $this->applyFilters($tasks, $filters);
        $matchingCollaboratorIds = $tasks->reorder()->distinct()->pluck('user_id')->map(fn ($id) => (int) $id)->values();

        $projectOptions = Project::query()->whereIn('user_id', $collaboratorIds)
            ->when($filters['user_id'] ?? null, fn ($query, $userId) => $query->where('user_id', $userId))
            ->orderBy('name')->get(['id', 'name', 'user_id']);

        $activeTasks = Task::query()->where(fn ($query) => $query
            ->whereIn('user_id', $collaboratorIds)
            ->orWhere(fn ($archive) => $archive->whereNull('user_id')->whereNotNull('owner_name')));
        $allTasks = Task::withTrashed()->where(fn ($query) => $query
            ->whereIn('user_id', $collaboratorIds)
            ->orWhere(fn ($archive) => $archive->whereNull('user_id')->whereNotNull('owner_name')));
        $totalActive = (clone $activeTasks)->count();
        $completed = (clone $activeTasks)->where('status', 'done')->count();
        $projectCount = Project::query()->where(fn ($query) => $query
            ->whereIn('user_id', $collaboratorIds)
            ->orWhere(fn ($archive) => $archive->whereNull('user_id')->whereNotNull('owner_name')))->count();

        return Inertia::render('Admin/Collaborators/Index', [
            'collaborators' => $collaborators,
            'matchingCollaboratorIds' => $matchingCollaboratorIds,
            'projects' => $projectOptions,
            'filters' => $filters,
            'today' => now()->toDateString(),
            'stats' => [
                'collaborators' => $collaborators->count(),
                'projects' => $projectCount,
                'active_tasks' => $totalActive,
                'completed_tasks' => $completed,
                'deleted_tasks' => (clone $allTasks)->onlyTrashed()->count(),
                'completion' => $totalActive > 0 ? (int) round(($completed / $totalActive) * 100) : 0,
            ],
        ]);
    }

    public function show(Request $request, User $user): Response
    {
        abort_unless($user->role === 'collaborator', 404);

        $filters = $this->validatedFilters($request, false, $user);
        $projects = Project::query()->where('user_id', $user->id)
            ->withCount('tasks')
            ->withCount(['tasks as completed_tasks_count' => fn ($query) => $query->where('status', 'done')])
            ->orderBy('name')->get();

        $reports = DailyReport::query()->where('user_id', $user->id)
            ->when($filters['date_from'], fn ($query, $date) => $query->whereDate('report_date', '>=', $date))
            ->when($filters['date_to'], fn ($query, $date) => $query->whereDate('report_date', '<=', $date))
            ->orderByDesc('report_date')->orderByDesc('created_at')->get();

        $tasks = Task::withTrashed()->with(['project:id,name', 'user:id,name'])
            ->where('user_id', $user->id);
        $this->applyFilters($tasks, $filters);

        $active = Task::query()->where('user_id', $user->id);
        $totalActive = (clone $active)->count();
        $completed = (clone $active)->where('status', 'done')->count();

        return Inertia::render('Admin/Collaborators/Show', [
            'collaborator' => $user->only(['id', 'name', 'email', 'is_active', 'deleted_at']),
            'projects' => $projects,
            'reports' => $reports,
            'tasks' => $tasks->orderByDesc('updated_at')->get(),
            'filters' => $filters,
            'today' => now()->toDateString(),
            'stats' => [
                'projects' => $projects->count(),
                'active_tasks' => $totalActive,
                'today' => (clone $active)->where('status', '<>', 'done')->whereDate('due_date', now()->toDateString())->count(),
                'upcoming' => (clone $active)->where('status', '<>', 'done')
                    ->where(fn ($query) => $query->whereDate('due_date', '<>', now()->toDateString())->orWhereNull('due_date'))->count(),
                'completed' => $completed,
                'deleted' => Task::onlyTrashed()->where('user_id', $user->id)->count(),
                'completion' => $totalActive > 0 ? (int) round(($completed / $totalActive) * 100) : 0,
            ],
        ]);
    }

    /** @return array<string, mixed> */
    private function validatedFilters(Request $request, bool $includeUser, ?User $user = null): array
    {
        $projectRule = Rule::exists('projects', 'id');
        if ($user) {
            $projectRule->where('user_id', $user->id);
        }

        $validated = $request->validate([
            'user_id' => [$includeUser ? 'nullable' : 'prohibited', 'integer', Rule::exists('users', 'id')->where('role', 'collaborator')],
            'project_id' => [
                'nullable', 'integer',
                $projectRule,
            ],
            'status' => ['nullable', Rule::in([...Task::STATUSES, 'deleted'])],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:date_from'],
        ]);

        return array_merge([
            'user_id' => '', 'project_id' => '', 'status' => '', 'date_from' => '', 'date_to' => '',
        ], $validated);
    }

    private function applyFilters(Builder $tasks, array $filters): void
    {
        if (filled($filters['user_id'])) {
            $tasks->where('user_id', $filters['user_id']);
        }

        if (filled($filters['project_id'])) {
            $tasks->where('project_id', $filters['project_id']);
        }

        if (($filters['status'] ?? '') === 'deleted') {
            $tasks->onlyTrashed();
        } elseif (filled($filters['status'])) {
            $tasks->whereNull('deleted_at')->where('status', $filters['status']);
        }

        if (filled($filters['date_from']) || filled($filters['date_to'])) {
            $from = $filters['date_from'] ?? null;
            $to = $filters['date_to'] ?? null;
            $tasks->where(fn ($query) => $query
                ->where(fn ($events) => $this->applyDateRange($events, 'due_date', $from, $to))
                ->orWhere(fn ($events) => $this->applyDateRange($events, 'completed_at', $from, $to))
                ->orWhere(fn ($events) => $this->applyDateRange($events, 'deleted_at', $from, $to)));
        }
    }

    private function applyDateRange(Builder $query, string $column, ?string $from, ?string $to): Builder
    {
        return $query->whereNotNull($column)
            ->when($from, fn ($builder) => $builder->whereDate($column, '>=', $from))
            ->when($to, fn ($builder) => $builder->whereDate($column, '<=', $to));
    }
}
