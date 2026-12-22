<?php

use App\Http\Controllers\Admin\CollaboratorController;
use App\Http\Controllers\Admin\UserController;
use App\Http\Controllers\CopilotController;
use App\Http\Controllers\DailyReportController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\HistoryController;
use App\Http\Controllers\MessageController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ProjectController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\TaskDeadlineNotificationController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return auth()->check() ? redirect()->route('dashboard') : redirect()->route('login');
});

Route::middleware('auth')->group(function () {
    Route::get('/dashboard', DashboardController::class)->name('dashboard');
    Route::get('/tasks', [TaskController::class, 'index'])->name('tasks.index');
    Route::get('/task-deadline-notifications', [TaskDeadlineNotificationController::class, 'index'])->middleware('throttle:120,1')->name('task-deadline-notifications.index');
    Route::post('/task-deadline-notifications/{notification}/read', [TaskDeadlineNotificationController::class, 'markRead'])->middleware('throttle:120,1')->name('task-deadline-notifications.read');
    Route::post('/task-deadline-notifications/read-all', [TaskDeadlineNotificationController::class, 'markAllRead'])->middleware('throttle:30,1')->name('task-deadline-notifications.read-all');
    Route::get('/history', [HistoryController::class, 'index'])->name('history.index');
    Route::get('/copilot', [CopilotController::class, 'index'])->name('copilot.index');
    Route::get('/copilot/conversations/{conversation}', [CopilotController::class, 'show'])->middleware('throttle:60,1')->name('copilot.conversations.show');
    Route::post('/copilot/chat', [CopilotController::class, 'chat'])->middleware('throttle:30,1')->name('copilot.chat');
    Route::delete('/copilot/conversations/{conversation}', [CopilotController::class, 'destroy'])->middleware('throttle:60,1')->name('copilot.conversations.destroy');
    Route::get('/messages', [MessageController::class, 'index'])->name('messages.index');
    Route::get('/messages/conversations/{conversation}/older', [MessageController::class, 'older'])->middleware('throttle:60,1')->name('messages.older');
    Route::get('/messages/updates', [MessageController::class, 'updates'])->middleware('throttle:120,1')->name('messages.updates');
    Route::get('/messages/unread-count', [MessageController::class, 'unreadCount'])->middleware('throttle:120,1')->name('messages.unread-count');
    Route::get('/messages/groups/{group}/photo', [MessageController::class, 'groupPhoto'])->name('messages.groups.photo');
    Route::post('/messages/groups', [MessageController::class, 'storeGroup'])->middleware('throttle:30,1')->name('messages.groups.store');
    Route::patch('/messages/groups/{group}', [MessageController::class, 'updateGroup'])->middleware('throttle:30,1')->name('messages.groups.update');
    Route::delete('/messages/groups/{group}', [MessageController::class, 'destroyGroup'])->middleware('admin')->name('messages.groups.destroy');
    Route::delete('/messages/groups/{group}/leave', [MessageController::class, 'leaveGroup'])->middleware('throttle:30,1')->name('messages.groups.leave');
    Route::post('/messages/conversations', [MessageController::class, 'storeConversation'])->middleware('throttle:30,1')->name('messages.conversations.store');
    Route::post('/messages/conversations/{conversation}/messages', [MessageController::class, 'store'])->middleware('throttle:30,1')->name('messages.store');
    Route::patch('/messages/{message}', [MessageController::class, 'updateMessage'])->middleware('throttle:30,1')->name('messages.update');
    Route::post('/messages/{message}/reactions', [MessageController::class, 'toggleReaction'])->middleware('throttle:60,1')->name('messages.reactions.toggle');
    Route::post('/messages/{message}/delete-for-me', [MessageController::class, 'deleteForMe'])->middleware('throttle:30,1')->name('messages.delete-for-me');
    Route::post('/messages/{message}/delete-for-everyone', [MessageController::class, 'deleteForEveryone'])->middleware('throttle:30,1')->name('messages.delete-for-everyone');
    Route::get('/messages/{message}/attachment', [MessageController::class, 'attachment'])->name('messages.attachment');
    Route::get('/messages/{message}/download', [MessageController::class, 'download'])->name('messages.download');
    Route::get('/reports', [DailyReportController::class, 'index'])->name('reports.index');
    Route::post('/reports', [DailyReportController::class, 'store'])->name('reports.store');
    Route::get('/reports/{dailyReport}/view', [DailyReportController::class, 'view'])->name('reports.view');
    Route::get('/reports/{dailyReport}/download', [DailyReportController::class, 'download'])->name('reports.download');
    Route::patch('/reports/{dailyReport}', [DailyReportController::class, 'update'])->name('reports.update');
    Route::delete('/reports/{dailyReport}', [DailyReportController::class, 'destroy'])->name('reports.destroy');
    Route::patch('/tasks/{task}/restore', [HistoryController::class, 'restore'])->withTrashed()->name('tasks.restore');
    Route::post('/tasks', [TaskController::class, 'store'])->name('tasks.store');
    Route::patch('/tasks/{task}', [TaskController::class, 'update'])->name('tasks.update');
    Route::patch('/tasks/{task}/status', [TaskController::class, 'updateStatus'])->name('tasks.status');
    Route::delete('/tasks/{task}', [TaskController::class, 'destroy'])->name('tasks.destroy');

    Route::get('/projects', [ProjectController::class, 'index'])->name('projects.index');
    Route::get('/projects/{project}', [ProjectController::class, 'show'])->name('projects.show');
    Route::post('/projects', [ProjectController::class, 'store'])->name('projects.store');
    Route::patch('/projects/{project}', [ProjectController::class, 'update'])->name('projects.update');
    Route::delete('/projects/{project}', [ProjectController::class, 'destroy'])->name('projects.destroy');
});

Route::middleware(['auth', 'admin'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/collaborators', [CollaboratorController::class, 'index'])->name('collaborators.index');
    Route::get('/collaborators/{user}', [CollaboratorController::class, 'show'])->name('collaborators.show');
    Route::get('/users', [UserController::class, 'index'])->name('users.index');
    Route::post('/users', [UserController::class, 'store'])->name('users.store');
    Route::patch('/users/{user}', [UserController::class, 'update'])->name('users.update');
    Route::patch('/users/{user}/status', [UserController::class, 'updateStatus'])->name('users.status');
    Route::delete('/users/{user}', [UserController::class, 'destroy'])->name('users.destroy');
});

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

require __DIR__.'/auth.php';
