<?php

namespace App\Http\Controllers\Admin;

use App\Actions\DeleteUserAccount;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Admin/Users', [
            'users' => User::query()
                ->withCount(['tasks', 'projects'])
                ->withCount(['tasks as completed_tasks_count' => fn ($query) => $query->where('status', 'done')])
                ->orderBy('name')->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:120'],
            'last_name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'role' => ['required', Rule::in(['admin', 'collaborator'])],
            'password' => ['required', 'string', 'min:8'],
        ]);
        $data['name'] = trim($data['first_name'].' '.$data['last_name']);
        unset($data['first_name'], $data['last_name']);
        $data['password'] = Hash::make($data['password']);
        $data['is_active'] = true;

        User::create($data);

        return back()->with('success', 'Utilisateur créé.');
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $data = $request->validate([
            'first_name' => ['required', 'string', 'max:120'],
            'last_name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'role' => ['required', Rule::in(['admin', 'collaborator'])],
            'password' => ['nullable', 'string', 'min:8'],
        ]);

        $data['name'] = trim($data['first_name'].' '.$data['last_name']);
        unset($data['first_name'], $data['last_name']);

        if ($user->is($request->user()) && $data['role'] !== 'admin') {
            return back()->withErrors(['role' => 'Vous ne pouvez pas retirer votre propre rôle administrateur.']);
        }

        if (! filled($data['password'])) {
            unset($data['password']);
        } else {
            $data['password'] = Hash::make($data['password']);
        }

        $user->update($data);

        return back()->with('success', 'Utilisateur mis à jour.');
    }

    public function updateStatus(Request $request, User $user): RedirectResponse
    {
        $data = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        abort_if($user->is($request->user()) && ! $data['is_active'], 422, 'Vous ne pouvez pas désactiver votre propre compte.');

        $user->update($data);

        return back()->with('success', $data['is_active'] ? 'Compte réactivé.' : 'Compte désactivé.');
    }

    public function destroy(Request $request, User $user, DeleteUserAccount $deleteUserAccount): RedirectResponse
    {
        abort_if($user->is($request->user()), 422, 'Vous ne pouvez pas supprimer votre propre compte.');
        abort_if($user->isAdmin() && User::where('role', 'admin')->count() <= 1, 422, 'Le dernier administrateur ne peut pas être supprimé.');

        $deleteUserAccount->handle($user);

        return back()->with('success', 'Compte supprimé définitivement. Ses projets, tâches et son historique ont été conservés.');
    }
}
