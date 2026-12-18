<?php

namespace App\Http\Controllers;

use App\Models\Project;
use App\Models\Task;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TaskController extends Controller
{
    public function index(Request $request): Response
    {
        $isAdmin = $request->user()->isAdmin();
        $projects = Project::query();
        if ($isAdmin) {
            $projects->where('user_id', $request->user()->id);
        } else {
            $projects->visibleTo($request->user());
        }

        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', Rule::in(Task::STATUSES)],
            'project_id' => [
                'nullable', 'integer',
                Rule::exists('projects', 'id')->where(fn ($query) => $query
                    ->whereIn('user_id', (clone $projects)->select('user_id'))),
            ],
            'due_date' => ['nullable', 'date_format:Y-m-d'],
            'view' => ['nullable', Rule::in(['table', 'kanban'])],
            'open_task' => ['nullable', 'integer'],
        ]);

        $tasks = Task::query()->with(['project:id,name,user_id', 'user:id,name'])
            ->where('user_id', $request->user()->id);

        if (! empty($validated['search'])) {
            $search = $validated['search'];
            $tasks->where(fn ($query) => $query
                ->where('title', 'like', "%{$search}%")
                ->orWhere('description', 'like', "%{$search}%"));
        }

        if (! empty($validated['status'])) {
            $tasks->where('status', $validated['status']);
        }

        if (! empty($validated['project_id'])) {
            $tasks->where('project_id', $validated['project_id']);
        }

        if (! empty($validated['due_date'])) {
            $tasks->whereDate('due_date', $validated['due_date']);
        }

        $paginatedTasks = $tasks->latest()->paginate(5)->withQueryString();
        $openTask = null;

        if (! empty($validated['open_task'])) {
            $openTask = Task::query()->with(['project:id,name', 'user:id,name'])->findOrFail($validated['open_task']);
            abort_unless($isAdmin || $openTask->user_id === $request->user()->id, 403);
        }

        return Inertia::render('Tasks/Index', [
            'tasks' => $paginatedTasks->items(),
            'pagination' => [
                'current_page' => $paginatedTasks->currentPage(),
                'last_page' => $paginatedTasks->lastPage(),
                'from' => $paginatedTasks->firstItem(),
                'to' => $paginatedTasks->lastItem(),
                'total' => $paginatedTasks->total(),
            ],
            'projects' => $projects->with('user:id,name')->orderBy('name')->get(['id', 'name', 'user_id']),
            'isAdmin' => $isAdmin,
            'openTask' => $openTask,
            'filters' => [
                'search' => $validated['search'] ?? '',
                'status' => $validated['status'] ?? '',
                'project_id' => $validated['project_id'] ?? '',
                'due_date' => $validated['due_date'] ?? '',
                'view' => $validated['view'] ?? 'table',
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $this->validatedData($request);
        $data['completed_at'] = $data['status'] === 'done' ? now() : null;
        $request->user()->tasks()->create($data);

        return back()->with('success', 'Tâche créée.');
    }

    public function update(Request $request, Task $task): RedirectResponse
    {
        abort_unless($task->user_id === $request->user()->id, 403);
        $data = $this->validatedData($request);
        if ($data['status'] === 'done' && $task->status !== 'done') {
            $data['completed_at'] = now();
        } elseif ($data['status'] !== 'done') {
            $data['completed_at'] = null;
        }
        $task->update($data);

        return back()->with('success', 'Tâche mise à jour.');
    }

    public function updateStatus(Request $request, Task $task): RedirectResponse
    {
        abort_unless($task->user_id === $request->user()->id, 403);
        $data = $request->validate([
            'status' => ['required', Rule::in(Task::STATUSES)],
        ]);
        $data['completed_at'] = $data['status'] === 'done'
            ? ($task->completed_at ?? now())
            : null;
        $task->update($data);

        return back()->with('success', 'Statut mis à jour.');
    }

    public function destroy(Request $request, Task $task): RedirectResponse
    {
        abort_unless($task->user_id === $request->user()->id, 403);
        $task->delete();

        return back()->with('success', 'Tâche supprimée.');
    }

    /** @return array<string, mixed> */
    private function validatedData(Request $request): array
    {
        $user = $request->user();
        $availableProjects = Project::query();
        if ($user->isAdmin()) {
            $availableProjects->where('user_id', $user->id);
        } else {
            $availableProjects->visibleTo($user);
        }

        return $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'status' => ['required', Rule::in(Task::STATUSES)],
            'priority' => ['required', Rule::in(Task::PRIORITIES)],
            'due_date' => ['nullable', 'date'],
            'project_id' => [
                'nullable',
                Rule::exists('projects', 'id')->where(fn ($query) => $query
                    ->whereIn('user_id', $availableProjects->select('user_id'))),
            ],
        ]);
    }
}
