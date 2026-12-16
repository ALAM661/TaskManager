<?php

namespace App\Http\Controllers;

use App\Models\Project;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProjectController extends Controller
{
    public function index(Request $request): Response
    {
        $projects = Project::query()->with('user:id,name')->withCount('tasks');

        if (! $request->user()->isAdmin()) {
            $projects->where('user_id', $request->user()->id);
        }

        return Inertia::render('Projects/Index', [
            'projects' => $projects->orderBy('name')->get(),
            'isAdmin' => $request->user()->isAdmin(),
            'today' => now()->toDateString(),
        ]);
    }

    public function show(Request $request, Project $project): Response
    {
        abort_unless($request->user()->isAdmin() || $project->user_id === $request->user()->id, 403);

        $project->load(['user:id,name', 'tasks' => fn ($query) => $query
            ->when($request->user()->isAdmin() === false, fn ($tasks) => $tasks->where('user_id', $request->user()->id))
            ->with('user:id,name')->orderBy('due_date')->orderBy('created_at')]);

        return Inertia::render('Projects/Show', [
            'project' => $project,
            'isAdmin' => $request->user()->isAdmin(),
            'today' => now()->toDateString(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->user()->projects()->create($this->validatedData($request, true));

        return back()->with('success', 'Projet créé.');
    }

    public function update(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->user_id === $request->user()->id, 403);
        $project->update($this->validatedData($request, false, $project));

        return back()->with('success', 'Projet mis à jour.');
    }

    public function destroy(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->user_id === $request->user()->id, 403);
        $project->delete();

        return back()->with('success', 'Projet supprimé.');
    }

    /** @return array<string, mixed> */
    private function validatedData(Request $request, bool $creating = false, ?Project $project = null): array
    {
        $startDate = $request->input('start_date');
        if ($project?->start_date && $request->has('start_date') === false) {
            $startDate = $project->start_date->toDateString();
        }

        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:5000'],
            'start_date' => [$creating ? 'required' : 'nullable', 'date_format:Y-m-d'],
            'due_date' => ['nullable', 'date_format:Y-m-d'],
        ];

        if (filled($startDate)) {
            $rules['due_date'][] = 'after_or_equal:'.$startDate;
        }

        return $request->validate($rules);
    }
}
