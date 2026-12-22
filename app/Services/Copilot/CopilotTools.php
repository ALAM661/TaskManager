<?php

namespace App\Services\Copilot;

use App\Models\DailyReport;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

class CopilotTools
{
    private const STATUS_LABELS = [
        'todo' => 'À faire',
        'in_progress' => 'En cours',
        'done' => 'Terminée',
    ];

    private const PRIORITY_LABELS = [
        'low' => 'Basse',
        'normal' => 'Normale',
        'high' => 'Haute',
        'urgent' => 'Urgente',
    ];

    public function __construct(private readonly User $user) {}

    /**
     * @return array<int, array<string, mixed>>
     */
    public function definitions(): array
    {
        return [
            [
                'type' => 'function',
                'function' => [
                    'name' => 'get_tasks',
                    'description' => 'Consulte les tâches réelles de l’utilisateur (ou de toute l’équipe pour un administrateur) avec filtres optionnels.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => [
                            'status' => [
                                'type' => 'string',
                                'enum' => Task::STATUSES,
                                'description' => 'Filtrer par statut : todo, in_progress ou done.',
                            ],
                            'priority' => [
                                'type' => 'string',
                                'enum' => Task::PRIORITIES,
                                'description' => 'Filtrer par priorité : low, normal, high ou urgent.',
                            ],
                            'search' => [
                                'type' => 'string',
                                'description' => 'Recherche textuelle dans le titre ou la description.',
                            ],
                            'overdue' => [
                                'type' => 'boolean',
                                'description' => 'true pour les tâches non terminées dont l’échéance est dépassée, false pour les exclure.',
                            ],
                            'due_from' => [
                                'type' => 'string',
                                'description' => 'Date d’échéance minimale au format YYYY-MM-DD.',
                            ],
                            'due_to' => [
                                'type' => 'string',
                                'description' => 'Date d’échéance maximale au format YYYY-MM-DD.',
                            ],
                            'project_id' => [
                                'type' => 'integer',
                                'description' => 'Identifiant d’un projet visible par l’utilisateur.',
                            ],
                            'limit' => [
                                'type' => 'integer',
                                'minimum' => 1,
                                'maximum' => 50,
                                'description' => 'Nombre maximum de tâches retournées (20 par défaut).',
                            ],
                        ],
                    ],
                ],
            ],
            [
                'type' => 'function',
                'function' => [
                    'name' => 'get_projects',
                    'description' => 'Consulte les projets visibles par l’utilisateur avec leur avancement réel et le nombre de tâches.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => (object) [],
                    ],
                ],
            ],
            [
                'type' => 'function',
                'function' => [
                    'name' => 'get_statistics',
                    'description' => 'Retourne les statistiques réelles des tâches, projets et rapports accessibles à l’utilisateur.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => (object) [],
                    ],
                ],
            ],
            [
                'type' => 'function',
                'function' => [
                    'name' => 'generate_report',
                    'description' => 'Prépare les données réelles nécessaires à un rapport journalier, hebdomadaire ou mensuel.',
                    'parameters' => [
                        'type' => 'object',
                        'properties' => [
                            'period' => [
                                'type' => 'string',
                                'enum' => ['daily', 'weekly', 'monthly'],
                                'description' => 'Période du rapport : daily, weekly ou monthly.',
                            ],
                            'reference_date' => [
                                'type' => 'string',
                                'description' => 'Date de référence au format YYYY-MM-DD (aujourd’hui par défaut).',
                            ],
                        ],
                        'required' => ['period'],
                    ],
                ],
            ],
        ];
    }

    /**
     * @param  array<string, mixed>  $arguments
     * @return array<string, mixed>
     */
    public function execute(string $name, array $arguments): array
    {
        return match ($name) {
            'get_tasks' => $this->getTasks($arguments),
            'get_projects' => $this->getProjects(),
            'get_statistics' => $this->getStatistics(),
            'generate_report' => $this->generateReport($arguments),
            default => ['error' => "Outil inconnu ou non autorisé : {$name}."],
        };
    }

    /**
     * @param  array<string, mixed>  $arguments
     * @return array<string, mixed>
     */
    private function getTasks(array $arguments): array
    {
        $query = $this->tasksQuery();
        $today = now()->toDateString();

        if (is_string($arguments['status'] ?? null) && in_array($arguments['status'], Task::STATUSES, true)) {
            $query->where('status', $arguments['status']);
        }

        if (is_string($arguments['priority'] ?? null) && in_array($arguments['priority'], Task::PRIORITIES, true)) {
            $query->where('priority', $arguments['priority']);
        }

        if (is_string($arguments['search'] ?? null) && trim($arguments['search']) !== '') {
            $search = trim($arguments['search']);
            $query->where(fn (Builder $tasks) => $tasks
                ->where('title', 'like', "%{$search}%")
                ->orWhere('description', 'like', "%{$search}%"));
        }

        if (array_key_exists('overdue', $arguments) && is_bool($arguments['overdue'])) {
            if ($arguments['overdue']) {
                $query->whereNotNull('due_date')
                    ->whereDate('due_date', '<', $today)
                    ->where('status', '!=', 'done');
            } else {
                $query->where(fn (Builder $tasks) => $tasks
                    ->where('status', 'done')
                    ->orWhereNull('due_date')
                    ->orWhereDate('due_date', '>=', $today));
            }
        }

        $dueFrom = $this->parseDate($arguments['due_from'] ?? null);
        if ($dueFrom) {
            $query->whereDate('due_date', '>=', $dueFrom->toDateString());
        }

        $dueTo = $this->parseDate($arguments['due_to'] ?? null);
        if ($dueTo) {
            $query->whereDate('due_date', '<=', $dueTo->toDateString());
        }

        if (isset($arguments['project_id']) && is_numeric($arguments['project_id'])) {
            $projectId = (int) $arguments['project_id'];
            $visible = $this->visibleProjectsQuery()->whereKey($projectId)->exists();
            if (! $visible) {
                return ['count' => 0, 'total' => 0, 'tasks' => []];
            }
            $query->where('project_id', $projectId);
        }

        $limit = isset($arguments['limit']) && is_numeric($arguments['limit'])
            ? (int) $arguments['limit']
            : 20;
        $limit = max(1, min(50, $limit));

        $total = (clone $query)->count();
        $tasks = $query->orderBy('due_date')->orderByDesc('id')->limit($limit)->get();

        return [
            'count' => $tasks->count(),
            'total' => $total,
            'scope' => $this->user->isAdmin() ? 'organization' : 'personal',
            'tasks' => $tasks->map(fn (Task $task) => $this->taskSnapshot($task))->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function getProjects(): array
    {
        return $this->projectsData();
    }

    /**
     * @return array<string, mixed>
     */
    private function getStatistics(): array
    {
        $tasks = $this->tasksQuery();
        $today = now()->toDateString();
        $total = (clone $tasks)->count();
        $done = (clone $tasks)->where('status', 'done')->count();
        $inProgress = (clone $tasks)->where('status', 'in_progress')->count();
        $todo = (clone $tasks)->where('status', 'todo')->count();
        $overdue = (clone $tasks)->whereNotNull('due_date')
            ->whereDate('due_date', '<', $today)
            ->where('status', '!=', 'done')
            ->count();
        $dueToday = (clone $tasks)->whereDate('due_date', $today)
            ->where('status', '!=', 'done')
            ->count();
        $weekEnd = CarbonImmutable::today()->endOfWeek(CarbonInterface::SUNDAY)->toDateString();
        $dueThisWeek = (clone $tasks)->whereNotNull('due_date')
            ->whereDate('due_date', '>=', $today)
            ->whereDate('due_date', '<=', $weekEnd)
            ->where('status', '!=', 'done')
            ->count();

        $priorityRows = (clone $tasks)
            ->selectRaw('priority, COUNT(*) as aggregate')
            ->groupBy('priority')
            ->pluck('aggregate', 'priority');
        $priorities = [];
        foreach (Task::PRIORITIES as $priority) {
            $priorities[$priority] = (int) ($priorityRows[$priority] ?? 0);
        }

        $projects = $this->projectsData();
        $progressValues = array_map(fn (array $project) => $project['stats']['progress'], $projects['projects']);
        $averageProgress = $progressValues === []
            ? 0
            : (int) round(array_sum($progressValues) / count($progressValues));

        $reportsQuery = DailyReport::query();
        if (! $this->user->isAdmin()) {
            $reportsQuery->where('user_id', $this->user->id);
        }

        $result = [
            'scope' => $this->user->isAdmin() ? 'organization' : 'personal',
            'tasks' => [
                'total' => $total,
                'todo' => $todo,
                'in_progress' => $inProgress,
                'done' => $done,
                'overdue' => $overdue,
                'due_today' => $dueToday,
                'due_this_week' => $dueThisWeek,
                'completion_rate' => $total > 0 ? (int) round(($done / $total) * 100) : 0,
                'by_priority' => $priorities,
            ],
            'projects' => [
                'total' => $projects['count'],
                'average_progress' => $averageProgress,
                'items' => $projects['projects'],
            ],
            'reports' => [
                'uploaded_total' => (clone $reportsQuery)->count(),
                'uploaded_this_month' => (clone $reportsQuery)
                    ->whereDate('report_date', '>=', now()->startOfMonth()->toDateString())
                    ->whereDate('report_date', '<=', now()->endOfMonth()->toDateString())
                    ->count(),
            ],
        ];

        if ($this->user->isAdmin()) {
            $result['team'] = $this->teamStatistics();
        }

        return $result;
    }

    /**
     * @param  array<string, mixed>  $arguments
     * @return array<string, mixed>
     */
    private function generateReport(array $arguments): array
    {
        $period = $arguments['period'] ?? null;
        if (! is_string($period) || ! in_array($period, ['daily', 'weekly', 'monthly'], true)) {
            return ['error' => 'Le paramètre period doit être daily, weekly ou monthly.'];
        }

        $reference = $this->parseDate($arguments['reference_date'] ?? null) ?? CarbonImmutable::today();
        $start = match ($period) {
            'daily' => $reference->startOfDay(),
            'weekly' => $reference->startOfWeek(CarbonInterface::MONDAY),
            'monthly' => $reference->startOfMonth(),
        };
        $end = match ($period) {
            'daily' => $start->endOfDay(),
            'weekly' => $start->endOfWeek(CarbonInterface::SUNDAY),
            'monthly' => $start->endOfMonth(),
        };

        $startDate = $start->toDateString();
        $endDate = $end->toDateString();
        $today = now()->toDateString();
        $tasks = $this->tasksQuery();
        $totalTasks = (clone $tasks)->count();
        $doneTotal = (clone $tasks)->where('status', 'done')->count();

        $overdueQuery = (clone $tasks)->whereNotNull('due_date')
            ->whereDate('due_date', '<', $today)
            ->where('status', '!=', 'done');

        $dueInPeriodQuery = (clone $tasks)
            ->whereDate('due_date', '>=', $startDate)
            ->whereDate('due_date', '<=', $endDate);

        $completedInPeriodQuery = (clone $tasks)
            ->where('status', 'done')
            ->whereDate('completed_at', '>=', $startDate)
            ->whereDate('completed_at', '<=', $endDate);

        $pendingHighQuery = (clone $tasks)
            ->where('status', '!=', 'done')
            ->whereIn('priority', ['high', 'urgent']);

        $uploadedReportsQuery = DailyReport::query();
        if (! $this->user->isAdmin()) {
            $uploadedReportsQuery->where('user_id', $this->user->id);
        }

        $uploadedReports = $uploadedReportsQuery
            ->whereDate('report_date', '>=', $startDate)
            ->whereDate('report_date', '<=', $endDate)
            ->orderByDesc('report_date')
            ->get(['title', 'report_date', 'owner_name'])
            ->map(fn (DailyReport $report) => [
                'title' => $report->title,
                'report_date' => $report->report_date?->toDateString(),
                'owner' => $report->owner_name,
            ])
            ->all();

        return [
            'period' => $period,
            'period_label' => match ($period) {
                'daily' => 'journalier',
                'weekly' => 'hebdomadaire',
                'monthly' => 'mensuel',
            },
            'period_start' => $startDate,
            'period_end' => $endDate,
            'reference_date' => $reference->toDateString(),
            'generated_at' => now()->toIso8601String(),
            'scope' => $this->user->isAdmin() ? 'organization' : 'personal',
            'user' => [
                'name' => $this->user->name,
                'role' => $this->user->role,
                'role_label' => $this->user->isAdmin() ? 'Administrateur' : 'Collaborateur',
            ],
            'summary' => [
                'total_tasks' => $totalTasks,
                'completion_rate' => $totalTasks > 0 ? (int) round(($doneTotal / $totalTasks) * 100) : 0,
                'overdue_tasks' => (clone $overdueQuery)->count(),
                'due_in_period' => (clone $dueInPeriodQuery)->count(),
                'completed_in_period' => (clone $completedInPeriodQuery)->count(),
                'created_in_period' => (clone $tasks)
                    ->whereDate('created_at', '>=', $startDate)
                    ->whereDate('created_at', '<=', $endDate)
                    ->count(),
                'pending_high_priority' => (clone $pendingHighQuery)->count(),
            ],
            'tasks' => [
                'overdue' => (clone $overdueQuery)
                    ->orderBy('due_date')
                    ->limit(20)
                    ->get()
                    ->map(fn (Task $task) => $this->taskSnapshot($task))
                    ->all(),
                'due_in_period' => (clone $dueInPeriodQuery)
                    ->orderBy('due_date')
                    ->limit(30)
                    ->get()
                    ->map(fn (Task $task) => $this->taskSnapshot($task))
                    ->all(),
                'completed_in_period' => (clone $completedInPeriodQuery)
                    ->orderByDesc('completed_at')
                    ->limit(20)
                    ->get()
                    ->map(fn (Task $task) => $this->taskSnapshot($task))
                    ->all(),
                'pending_high_priority' => (clone $pendingHighQuery)
                    ->orderBy('due_date')
                    ->limit(15)
                    ->get()
                    ->map(fn (Task $task) => $this->taskSnapshot($task))
                    ->all(),
            ],
            'projects' => $this->projectsData(),
            'uploaded_reports' => $uploadedReports,
            'team' => $this->user->isAdmin() ? $this->teamReportStatistics($startDate, $endDate) : null,
            'data_source' => 'MySQL - données réelles filtrées selon les permissions de l’utilisateur',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function projectsData(): array
    {
        $today = now()->toDateString();
        $projects = $this->visibleProjectsQuery()
            ->orderBy('name')
            ->get()
            ->map(function (Project $project) use ($today) {
                $tasks = Task::query()->where('project_id', $project->id);
                if (! $this->user->isAdmin()) {
                    $tasks->where('user_id', $this->user->id);
                }

                $total = (clone $tasks)->count();
                $done = (clone $tasks)->where('status', 'done')->count();
                $inProgress = (clone $tasks)->where('status', 'in_progress')->count();
                $todo = (clone $tasks)->where('status', 'todo')->count();
                $overdue = (clone $tasks)->whereNotNull('due_date')
                    ->whereDate('due_date', '<', $today)
                    ->where('status', '!=', 'done')
                    ->count();

                return [
                    'id' => $project->id,
                    'name' => $project->name,
                    'description' => $project->description ? Str::limit($project->description, 300) : null,
                    'start_date' => $project->start_date?->toDateString(),
                    'due_date' => $project->due_date?->toDateString(),
                    'owner' => $project->user?->name,
                    'is_overdue' => $project->due_date !== null
                        && $project->due_date->toDateString() < $today
                        && $done < $total,
                    'stats' => [
                        'total' => $total,
                        'todo' => $todo,
                        'in_progress' => $inProgress,
                        'done' => $done,
                        'overdue' => $overdue,
                        'progress' => $total > 0 ? (int) round(($done / $total) * 100) : 0,
                    ],
                ];
            })
            ->values()
            ->all();

        return [
            'count' => count($projects),
            'projects' => $projects,
        ];
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function teamStatistics(): array
    {
        return User::query()
            ->whereNull('deleted_at')
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'role'])
            ->map(function (User $member) {
                $tasks = Task::query()->where('user_id', $member->id);
                $total = (clone $tasks)->count();
                $done = (clone $tasks)->where('status', 'done')->count();

                return [
                    'name' => $member->name,
                    'role' => $member->role,
                    'total_tasks' => $total,
                    'todo' => (clone $tasks)->where('status', 'todo')->count(),
                    'in_progress' => (clone $tasks)->where('status', 'in_progress')->count(),
                    'done' => $done,
                    'overdue' => (clone $tasks)->whereNotNull('due_date')
                        ->whereDate('due_date', '<', now()->toDateString())
                        ->where('status', '!=', 'done')
                        ->count(),
                    'completion_rate' => $total > 0 ? (int) round(($done / $total) * 100) : 0,
                ];
            })
            ->all();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function teamReportStatistics(string $startDate, string $endDate): array
    {
        $today = now()->toDateString();

        return User::query()
            ->whereNull('deleted_at')
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'role'])
            ->map(function (User $member) use ($startDate, $endDate, $today) {
                $tasks = Task::query()->where('user_id', $member->id);
                $total = (clone $tasks)->count();
                $done = (clone $tasks)->where('status', 'done')->count();

                return [
                    'name' => $member->name,
                    'role' => $member->role,
                    'total_tasks' => $total,
                    'due_in_period' => (clone $tasks)
                        ->whereDate('due_date', '>=', $startDate)
                        ->whereDate('due_date', '<=', $endDate)
                        ->count(),
                    'completed_in_period' => (clone $tasks)
                        ->where('status', 'done')
                        ->whereDate('completed_at', '>=', $startDate)
                        ->whereDate('completed_at', '<=', $endDate)
                        ->count(),
                    'overdue' => (clone $tasks)
                        ->whereNotNull('due_date')
                        ->whereDate('due_date', '<', $today)
                        ->where('status', '!=', 'done')
                        ->count(),
                    'completion_rate' => $total > 0 ? (int) round(($done / $total) * 100) : 0,
                ];
            })
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    private function taskSnapshot(Task $task): array
    {
        $today = now()->toDateString();
        $dueDate = $task->due_date?->toDateString();

        return [
            'id' => $task->id,
            'title' => $task->title,
            'description' => $task->description ? Str::limit($task->description, 300) : null,
            'status' => $task->status,
            'status_label' => self::STATUS_LABELS[$task->status] ?? $task->status,
            'priority' => $task->priority,
            'priority_label' => self::PRIORITY_LABELS[$task->priority] ?? $task->priority,
            'due_date' => $dueDate,
            'is_overdue' => $dueDate !== null && $dueDate < $today && $task->status !== 'done',
            'project' => $task->project?->name,
            'owner' => $task->user?->name,
            'completed_at' => $task->completed_at?->toIso8601String(),
            'created_at' => $task->created_at?->toIso8601String(),
        ];
    }

    private function tasksQuery(): Builder
    {
        $query = Task::query()->with(['project:id,name', 'user:id,name']);

        if (! $this->user->isAdmin()) {
            $query->where('user_id', $this->user->id);
        }

        return $query;
    }

    private function visibleProjectsQuery(): Builder
    {
        return Project::query()
            ->with('user:id,name')
            ->visibleTo($this->user);
    }

    private function parseDate(mixed $value): ?CarbonImmutable
    {
        if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            return null;
        }

        try {
            $date = CarbonImmutable::createFromFormat('!Y-m-d', $value);

            return $date && $date->format('Y-m-d') === $value ? $date : null;
        } catch (\Throwable) {
            return null;
        }
    }
}
