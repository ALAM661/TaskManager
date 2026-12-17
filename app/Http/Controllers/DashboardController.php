<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $isAdmin = $request->user()->isAdmin();
        $tasks = Task::query();

        if (! $isAdmin) {
            $tasks->where('user_id', $request->user()->id);
        }

        $stats = [
            'total' => (clone $tasks)->count(),
            'todo' => (clone $tasks)->where('status', 'todo')->count(),
            'in_progress' => (clone $tasks)->where('status', 'in_progress')->count(),
            'done' => (clone $tasks)->where('status', 'done')->count(),
            'overdue' => (clone $tasks)->whereNotNull('due_date')
                ->whereDate('due_date', '<', now()->toDateString())
                ->where('status', '!=', 'done')->count(),
            'completion' => (clone $tasks)->count() > 0
                ? (int) round(((clone $tasks)->where('status', 'done')->count() / (clone $tasks)->count()) * 100)
                : 0,
        ];

        $recentTasks = (clone $tasks)->with(['project:id,name', 'user:id,name'])
            ->latest()->limit(6)->get();

        return Inertia::render('Dashboard', [
            'stats' => $stats,
            'recentTasks' => $recentTasks,
            'isAdmin' => $isAdmin,
            'hasProjects' => $isAdmin ? null : Project::query()->visibleTo($request->user())->exists(),
            'activeUsers' => $isAdmin ? User::where('is_active', true)->count() : null,
        ]);
    }
}
