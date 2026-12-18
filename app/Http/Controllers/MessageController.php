<?php

namespace App\Http\Controllers;

use App\Models\Conversation;
use App\Models\Message;
use App\Models\MessageReaction;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MessageController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $filters = $request->validate([
            'conversation' => ['nullable', 'integer'],
            'view' => $this->viewRules($user),
        ]);
        $view = $filters['view'] ?? 'mine';
        $selectedConversation = null;
        $messages = collect();
        $hasOlderMessages = false;

        if (! empty($filters['conversation'])) {
            $selectedConversation = match ($view) {
                'team' => $this->teamConversationForAdmin($filters['conversation'], $user),
                'groups' => $this->groupConversationForUser($filters['conversation'], $user),
                default => $this->conversationForUser($filters['conversation'], $user),
            };
            if ($view === 'team') {
                $this->logTeamConversationConsultation($request, $selectedConversation, 'open');
            } elseif ($view === 'groups') {
                $this->markGroupAsRead($selectedConversation, $user);
            } else {
                $this->markConversationAsRead($selectedConversation, $user);
            }
            $messages = $this->visibleMessages($selectedConversation, $user)
                ->with(['sender:id,name', 'reactions', 'replyTo.sender:id,name', 'replyTo.hiddenBy:id'])
                ->orderByDesc('id')->limit(101)->get();
            $hasOlderMessages = $messages->count() > 100;
            $messages = $messages->take(100)->reverse()->values();
        }

        $conversations = $user->isAdmin()
            ? [...$this->conversationSummaries($user, 'mine'), ...$this->conversationSummaries($user, 'team'), ...$this->conversationSummaries($user, 'groups')]
            : [...$this->conversationSummaries($user, 'mine'), ...$this->conversationSummaries($user, 'groups')];
        $readOnlyTeamConversation = $view === 'team' && $selectedConversation !== null;

        return Inertia::render('Messages/Index', [
            'conversations' => $conversations,
            'users' => User::query()->where('is_active', true)->where('id', '<>', $user->id)
                ->orderBy('name')->get(['id', 'name', 'role']),
            'groupCandidates' => User::query()
                ->where('id', '<>', $user->id)
                ->when(! $user->isAdmin(), fn (Builder $members) => $members->where('is_active', true))
                ->orderBy('name')->get(['id', 'name', 'role', 'is_active']),
            'selectedConversationId' => $selectedConversation?->id,
            'selectedParticipant' => $selectedConversation && ! $readOnlyTeamConversation && ! $selectedConversation->isGroup()
                ? $this->otherParticipant($selectedConversation, $user) : null,
            'selectedParticipants' => $selectedConversation && ($readOnlyTeamConversation || $selectedConversation->isGroup())
                ? $this->conversationParticipants($selectedConversation)
                : [],
            'selectedGroup' => $selectedConversation?->isGroup() ? $this->groupPayload($selectedConversation, $user) : null,
            'selectedConversationView' => $selectedConversation ? ($selectedConversation->isGroup() ? 'groups' : $view) : null,
            'messages' => $messages->map(fn (Message $message) => $this->messagePayload($message, $user, $view))->values(),
            'hasOlderMessages' => $hasOlderMessages,
            'unreadCount' => Message::unreadCountFor($user),
            'isAdmin' => $user->isAdmin(),
            'view' => $view,
        ]);
    }

    public function storeGroup(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'member_ids' => ['required', 'array', 'min:1'],
            'member_ids.*' => ['required', 'integer', 'distinct', Rule::exists('users', 'id')->where('is_active', true)],
            'photo' => ['nullable', 'image', 'max:5120'],
        ]);

        $photoPath = $request->file('photo')?->store('messages/groups', 'local');

        try {
            $group = DB::transaction(function () use ($data, $photoPath, $request) {
                $group = Conversation::query()->create([
                    'type' => Conversation::TYPE_GROUP,
                    'name' => trim($data['name']),
                    'photo_path' => $photoPath,
                    'created_by' => $request->user()->id,
                ]);
                $members = [...array_map('intval', $data['member_ids']), (int) $request->user()->id];
                $group->members()->sync(array_unique($members));

                return $group;
            });
        } catch (\Throwable $exception) {
            if ($photoPath) {
                Storage::disk('local')->delete($photoPath);
            }

            throw $exception;
        }

        return to_route('messages.index', ['view' => 'groups', 'conversation' => $group->id])
            ->with('success', 'Groupe créé.');
    }

    public function updateGroup(Request $request, Conversation $group): RedirectResponse
    {
        abort_unless($group->isGroup(), 404);
        abort_unless($this->canManageGroup($group, $request->user()), 403);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'member_ids' => ['sometimes', 'array'],
            'member_ids.*' => ['required', 'integer', 'distinct', Rule::exists('users', 'id')->where('is_active', true)],
            'photo' => ['nullable', 'image', 'max:5120'],
        ]);

        $newPhotoPath = $request->file('photo')?->store('messages/groups', 'local');
        $oldPhotoPath = $newPhotoPath ? $group->photo_path : null;

        try {
            $archived = DB::transaction(function () use ($data, $newPhotoPath, $group, $request) {
                $previousOwnerId = (int) $group->created_by;
                $previousOwner = $previousOwnerId ? User::withTrashed()->find($previousOwnerId) : null;
                $group->update([
                    'name' => trim($data['name']),
                    ...($newPhotoPath ? ['photo_path' => $newPhotoPath] : []),
                ]);
                $members = array_map('intval', $data['member_ids'] ?? []);
                if ($previousOwnerId === (int) $request->user()->id) {
                    $members[] = (int) $request->user()->id;
                }
                $members = array_values(array_unique($members));
                $existingMemberIds = $group->members()->pluck('users.id')->map(fn ($id) => (int) $id)->all();
                $newMemberIds = array_diff($members, $existingMemberIds);
                $group->members()->sync($members);
                $latestMessageId = $group->messages()->max('id');
                if ($latestMessageId) {
                    foreach ($newMemberIds as $memberId) {
                        $group->members()->updateExistingPivot($memberId, ['last_read_message_id' => $latestMessageId]);
                    }
                }

                if ($previousOwnerId && ! in_array($previousOwnerId, $members, true)) {
                    $successor = $this->activeGroupSuccessor($group);
                    if ($successor) {
                        $group->update(['created_by' => $successor->id]);
                        $this->announceGroupResponsibilityChange($group, $previousOwner?->name, $successor);
                    }
                }

                $archived = ! $group->members()->where('users.is_active', true)->exists();
                if ($archived) {
                    $group->delete();
                }

                return $archived;
            });
        } catch (\Throwable $exception) {
            if ($newPhotoPath) {
                Storage::disk('local')->delete($newPhotoPath);
            }

            throw $exception;
        }

        if ($oldPhotoPath) {
            Storage::disk('local')->delete($oldPhotoPath);
        }

        return to_route('messages.index', $archived
            ? ['view' => 'groups']
            : ['view' => 'groups', 'conversation' => $group->id])
            ->with('success', $archived ? 'Groupe archivé. Son historique est conservé.' : 'Groupe mis à jour.');
    }

    public function leaveGroup(Request $request, Conversation $group): RedirectResponse
    {
        abort_unless($group->isGroup(), 404);
        abort_unless($group->members()->where('users.id', $request->user()->id)->exists(), 404);

        [$archived, $responsibilityTransferred] = DB::transaction(function () use ($group, $request) {
            $group = Conversation::query()->whereKey($group->id)->lockForUpdate()->firstOrFail();
            abort_unless($group->members()->where('users.id', $request->user()->id)->exists(), 404);

            $isCreator = (int) $group->created_by === (int) $request->user()->id;
            $successor = $isCreator ? $this->activeGroupSuccessor($group, (int) $request->user()->id) : null;
            $group->members()->detach($request->user()->id);

            if ($isCreator && $successor) {
                $group->update(['created_by' => $successor->id]);
                $this->announceGroupResponsibilityChange($group, $request->user()->name, $successor);
            }

            $hasActiveMembers = $group->members()->where('users.is_active', true)->exists();
            $archived = ! $hasActiveMembers;
            if ($archived) {
                $group->delete();
            }

            return [$archived, $isCreator && $successor !== null];
        });

        $message = $archived
            ? 'Groupe archivé. Son historique est conservé.'
            : ($responsibilityTransferred ? 'Vous avez quitté le groupe. La responsabilité a été transférée.' : 'Vous avez quitté le groupe.');

        return to_route('messages.index', ['view' => 'groups'])->with('success', $message);
    }

    public function destroyGroup(Request $request, Conversation $group): RedirectResponse
    {
        abort_unless($request->user()->isAdmin(), 403);
        abort_unless($group->isGroup(), 404);

        $group->delete();

        return to_route('messages.index', ['view' => 'groups'])->with('success', 'Groupe supprimé.');
    }

    public function groupPhoto(Request $request, Conversation $group)
    {
        $group = $this->groupConversationForUser($group->id, $request->user());
        abort_unless($group->photo_path && Storage::disk('local')->exists($group->photo_path), 404);

        return Storage::disk('local')->response($group->photo_path, null, [
            'Content-Type' => Storage::disk('local')->mimeType($group->photo_path) ?? 'application/octet-stream',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    public function older(Request $request, Conversation $conversation): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'before_id' => ['required', 'integer', 'min:1'],
            'view' => $this->viewRules($user),
        ]);
        $view = $data['view'] ?? 'mine';
        $readOnlyTeamConversation = $view === 'team';
        $conversation = match ($view) {
            'team' => $this->teamConversationForAdmin($conversation->id, $user),
            'groups' => $this->groupConversationForUser($conversation->id, $user),
            default => $this->conversationForUser($conversation->id, $user),
        };
        if ($readOnlyTeamConversation) {
            $this->logTeamConversationConsultation($request, $conversation, 'load_older');
        }
        $messages = $this->visibleMessages($conversation, $request->user())
            ->where('id', '<', $data['before_id'])
            ->with(['sender:id,name', 'reactions', 'replyTo.sender:id,name', 'replyTo.hiddenBy:id'])
            ->orderByDesc('id')->limit(51)->get();
        $hasMore = $messages->count() > 50;
        $messages = $messages->take(50)->reverse()->values();

        return response()->json([
            'messages' => $messages->map(fn (Message $message) => $this->messagePayload($message, $user, $view))->values(),
            'has_more' => $hasMore,
        ]);
    }

    public function storeConversation(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'recipient_id' => [
                'required', 'integer',
                Rule::exists('users', 'id')->where('is_active', true),
            ],
        ]);

        abort_if((int) $data['recipient_id'] === (int) $request->user()->id, 422);

        $recipient = User::query()->where('is_active', true)->findOrFail($data['recipient_id']);
        $participants = [(int) $request->user()->id, (int) $recipient->id];
        sort($participants, SORT_NUMERIC);

        $conversation = Conversation::query()->firstOrCreate([
            'user_one_id' => $participants[0],
            'user_two_id' => $participants[1],
        ]);

        return to_route('messages.index', ['conversation' => $conversation->id]);
    }

    public function store(Request $request, Conversation $conversation): RedirectResponse
    {
        $conversation = $this->conversationForMessaging($conversation->id, $request->user());
        $validator = Validator::make($request->all(), [
            'type' => ['nullable', Rule::in(['text', 'sticker'])],
            'body' => ['nullable', 'string', 'max:10000'],
            'sticker_key' => ['nullable', 'string', Rule::in(Message::allowedStickerKeys())],
            'attachment' => ['nullable', 'file', 'max:20480'],
            'reply_to_id' => ['nullable', 'integer'],
        ], [
            'attachment.max' => 'La pièce jointe ne peut pas dépasser 20 Mo.',
        ]);
        $validator->after(function ($validator) use ($request) {
            $type = $request->input('type', 'text');
            if ($type === 'sticker' && blank($request->input('sticker_key'))) {
                $validator->errors()->add('sticker_key', 'Sélectionnez un sticker valide.');
            } elseif ($type === 'sticker' && (filled($request->input('body')) || $request->hasFile('attachment'))) {
                $validator->errors()->add('sticker_key', 'Un sticker doit être envoyé seul.');
            } elseif ($type !== 'sticker' && filled($request->input('sticker_key'))) {
                $validator->errors()->add('sticker_key', 'Le sticker sélectionné est invalide.');
            } elseif ($type !== 'sticker' && blank($request->input('body')) && ! $request->hasFile('attachment')) {
                $validator->errors()->add('body', 'Saisissez un message ou ajoutez une pièce jointe.');
            }
        });
        $data = $validator->validate();
        $replyTo = ! empty($data['reply_to_id'])
            ? $this->visibleMessages($conversation, $request->user())->findOrFail($data['reply_to_id'])
            : null;

        $file = $data['attachment'] ?? null;
        $path = $file?->store('messages/'.$conversation->id, 'local');

        try {
            DB::transaction(fn () => $conversation->messages()->create([
                'sender_id' => $request->user()->id,
                'reply_to_id' => $replyTo?->id,
                'type' => $data['type'] ?? 'text',
                'sticker_key' => ($data['type'] ?? 'text') === 'sticker' ? $data['sticker_key'] : null,
                'body' => ($data['type'] ?? 'text') === 'sticker' ? null : (filled($data['body'] ?? null) ? trim($data['body']) : null),
                'attachment_path' => ($data['type'] ?? 'text') === 'sticker' ? null : $path,
                'attachment_name' => ($data['type'] ?? 'text') === 'sticker' || ! $file ? null : $this->safeOriginalName($file->getClientOriginalName()),
                'attachment_mime' => ($data['type'] ?? 'text') === 'sticker' ? null : $file?->getMimeType(),
                'attachment_size' => ($data['type'] ?? 'text') === 'sticker' ? null : $file?->getSize(),
            ]));
        } catch (\Throwable $exception) {
            if ($path) {
                Storage::disk('local')->delete($path);
            }

            throw $exception;
        }

        return back()->with('success', 'Message envoyé.');
    }

    public function updateMessage(Request $request, Message $message): RedirectResponse
    {
        $message = $this->messageForUser($message->id, $request->user());
        abort_unless((int) $message->sender_id === (int) $request->user()->id, 403);
        abort_if($message->deleted_for_everyone_at !== null || $message->type === 'sticker', 404);
        $data = $request->validate(['body' => ['required', 'string', 'max:10000']]);

        $message->update([
            'body' => trim($data['body']),
            'edited_at' => now(),
        ]);

        return back()->with('success', 'Message modifié.');
    }

    public function updates(Request $request): JsonResponse
    {
        $data = $request->validate([
            'conversation' => ['nullable', 'integer'],
            'after_id' => ['nullable', 'integer', 'min:0'],
            'message_ids' => ['nullable', 'string', 'max:10000'],
            'view' => $this->viewRules($request->user()),
        ]);
        $user = $request->user();
        $view = $data['view'] ?? 'mine';
        $readOnlyTeamConversation = $view === 'team';
        $conversation = null;
        if (! empty($data['conversation'])) {
            $conversation = match ($view) {
                'team' => $this->teamConversationForAdmin($data['conversation'], $user),
                'groups' => $this->groupConversationForUser($data['conversation'], $user),
                default => $this->conversationForUser($data['conversation'], $user),
            };
        }
        $newMessages = collect();
        $readMessageIds = [];
        $deletedMessageIds = [];
        $nextAfter = (int) ($data['after_id'] ?? 0);

        if ($conversation) {
            $afterId = $nextAfter;
            $newMessages = $this->visibleMessages($conversation, $user)
                ->where('id', '>', $afterId)
                ->with(['sender:id,name', 'reactions', 'replyTo.sender:id,name', 'replyTo.hiddenBy:id'])
                ->orderBy('id')->limit(100)->get();

            $now = now();
            $incomingIds = $newMessages->filter(fn (Message $message) => (int) $message->sender_id !== (int) $user->id && $message->read_at === null
            )->modelKeys();
            if ($incomingIds !== [] && ! $readOnlyTeamConversation) {
                if ($conversation->isGroup()) {
                    $this->markGroupAsRead($conversation, $user);
                } else {
                    $conversation->messages()->whereIn('id', $incomingIds)->update(['read_at' => $now]);
                    $newMessages->each(function (Message $message) use ($incomingIds, $now) {
                        if (in_array($message->id, $incomingIds, true)) {
                            $message->setAttribute('read_at', $now);
                        }
                    });
                }
            }

            $latestConversationMessageId = (int) ($conversation->messages()->max('id') ?? $afterId);
            $nextAfter = $newMessages->count() >= 100
                ? (int) $newMessages->last()->id
                : max($afterId, $latestConversationMessageId);

            $readMessageIds = $readOnlyTeamConversation || $conversation->isGroup() ? [] : $this->visibleMessages($conversation, $user)
                ->where('sender_id', $user->id)->whereNotNull('read_at')
                ->orderByDesc('id')->limit(100)->pluck('id')->map(fn ($id) => (int) $id)->all();
            $deletedMessageIds = $conversation->messages()->whereNotNull('deleted_for_everyone_at')
                ->where('updated_at', '>=', now()->subMinutes(5))
                ->pluck('id')->map(fn ($id) => (int) $id)->all();
            $requestedMessageIds = collect(explode(',', $data['message_ids'] ?? ''))
                ->filter(fn ($id) => ctype_digit($id))
                ->map(fn ($id) => (int) $id)
                ->unique()->take(500)->values();
            $reactionStateQuery = $this->visibleMessages($conversation, $user)
                ->with(['reactions', 'sender:id,name', 'replyTo.sender:id,name', 'replyTo.hiddenBy:id']);
            if ($requestedMessageIds->isNotEmpty()) {
                $reactionStateQuery->whereIn('id', $requestedMessageIds);
            } else {
                $reactionStateQuery->orderByDesc('id')->limit(100);
            }
            $reactionStates = $reactionStateQuery->get()
                ->map(fn (Message $message) => [
                    'id' => $message->id,
                    'reactions' => $this->reactionPayload($message, $user),
                    'message' => $this->messagePayload($message, $user, $view),
                ])->values();
        } else {
            $reactionStates = collect();
        }

        $conversations = $user->isAdmin()
            ? [...$this->conversationSummaries($user, 'mine'), ...$this->conversationSummaries($user, 'team'), ...$this->conversationSummaries($user, 'groups')]
            : [...$this->conversationSummaries($user, 'mine'), ...$this->conversationSummaries($user, 'groups')];

        return response()->json([
            'conversations' => $conversations,
            'messages' => $newMessages->map(fn (Message $message) => $this->messagePayload($message, $user, $view))->values(),
            'read_message_ids' => $readMessageIds,
            'deleted_message_ids' => $deletedMessageIds,
            'reaction_states' => $reactionStates,
            'next_after' => $nextAfter,
            'unread_count' => Message::unreadCountFor($user),
        ]);
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return response()->json(['unread_count' => Message::unreadCountFor($request->user())]);
    }

    public function toggleReaction(Request $request, Message $message): RedirectResponse
    {
        $data = $request->validate([
            'emoji' => ['required', 'string', Rule::in(Message::REACTION_EMOJIS)],
        ]);
        $message = $this->messageForUser($message->id, $request->user());
        abort_if($message->deleted_for_everyone_at !== null, 404);

        $reaction = MessageReaction::query()
            ->where('message_id', $message->id)
            ->where('user_id', $request->user()->id)
            ->where('emoji', $data['emoji'])
            ->first();

        if ($reaction) {
            $reaction->delete();
        } else {
            MessageReaction::query()->firstOrCreate([
                'message_id' => $message->id,
                'user_id' => $request->user()->id,
                'emoji' => $data['emoji'],
            ]);
        }
        $message->touch();

        return back();
    }

    public function deleteForMe(Request $request, Message $message): RedirectResponse
    {
        $message = $this->messageForUser($message->id, $request->user());
        $message->hiddenBy()->syncWithoutDetaching([$request->user()->id]);

        return back();
    }

    public function deleteForEveryone(Request $request, Message $message): RedirectResponse
    {
        $message = $this->messageForUser($message->id, $request->user());
        abort_unless((int) $message->sender_id === (int) $request->user()->id, 403);
        abort_if($message->deleted_for_everyone_at !== null, 404);

        $attachmentPath = $message->attachment_path;
        $message->forceFill([
            'body' => null,
            'sticker_key' => null,
            'attachment_path' => null,
            'attachment_name' => null,
            'attachment_mime' => null,
            'attachment_size' => null,
            'deleted_for_everyone_at' => now(),
        ])->save();
        $message->reactions()->delete();

        if ($attachmentPath) {
            Storage::disk('local')->delete($attachmentPath);
        }

        return back();
    }

    public function attachment(Request $request, Message $message)
    {
        $user = $request->user();
        $view = $this->readerView($request, $user);
        $message = $this->messageForReader($message->id, $user, $view);
        if ($view === 'team') {
            $this->logTeamConversationConsultation($request, $message->conversation, 'attachment_preview');
        }
        abort_unless($message->attachment_path && Storage::disk('local')->exists($message->attachment_path), 404);

        $name = $this->safeOriginalName($message->attachment_name ?? 'piece-jointe');
        $mime = $message->attachment_mime ?? 'application/octet-stream';
        $headers = [
            'Content-Type' => $mime,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ];
        $canPreview = $mime === 'application/pdf'
            || in_array($mime, ['image/jpeg', 'image/png', 'image/gif', 'image/webp'], true);

        if ($canPreview) {
            return Storage::disk('local')->response($message->attachment_path, $name, $headers, 'inline');
        }

        return Storage::disk('local')->download($message->attachment_path, $name, $headers);
    }

    public function download(Request $request, Message $message)
    {
        $user = $request->user();
        $view = $this->readerView($request, $user);
        $message = $this->messageForReader($message->id, $user, $view);
        if ($view === 'team') {
            $this->logTeamConversationConsultation($request, $message->conversation, 'attachment_download');
        }
        abort_unless($message->attachment_path && Storage::disk('local')->exists($message->attachment_path), 404);

        return Storage::disk('local')->download(
            $message->attachment_path,
            $this->safeOriginalName($message->attachment_name ?? 'piece-jointe'),
            ['X-Content-Type-Options' => 'nosniff', 'Cache-Control' => 'private, no-store'],
        );
    }

    private function conversationForUser(int|string $conversationId, User $user): Conversation
    {
        return Conversation::query()->forParticipant($user)
            ->with(['userOne:id,name,role', 'userTwo:id,name,role'])
            ->findOrFail($conversationId);
    }

    private function groupConversationForUser(int|string $conversationId, User $user): Conversation
    {
        return Conversation::query()->where('type', Conversation::TYPE_GROUP)
            ->when(! $user->isAdmin(), fn (Builder $groups) => $groups->whereHas('members', fn (Builder $members) => $members->where('users.id', $user->id)))
            ->with(['members:id,name,role'])
            ->findOrFail($conversationId);
    }

    private function canManageGroup(Conversation $group, User $user): bool
    {
        return $user->isAdmin()
            || ((int) $group->created_by === (int) $user->id
                && $group->members()->where('users.id', $user->id)->exists());
    }

    private function activeGroupSuccessor(Conversation $group, ?int $excludingUserId = null): ?User
    {
        return $group->members()
            ->where('users.is_active', true)
            ->when($excludingUserId, fn (Builder $members) => $members->where('users.id', '<>', $excludingUserId))
            ->orderByRaw("CASE WHEN users.role = 'admin' THEN 0 ELSE 1 END")
            ->orderBy('conversation_participants.joined_at')
            ->orderBy('users.id')
            ->first();
    }

    private function announceGroupResponsibilityChange(Conversation $group, ?string $previousOwnerName, User $newOwner): void
    {
        $body = $previousOwnerName
            ? "{$previousOwnerName} n’est plus responsable. {$newOwner->name} reprend la responsabilité du groupe."
            : "{$newOwner->name} est le nouveau responsable du groupe.";

        $group->messages()->create([
            'sender_id' => $newOwner->id,
            'type' => 'system',
            'body' => $body,
        ]);
    }

    private function conversationForMessaging(int|string $conversationId, User $user): Conversation
    {
        $conversation = Conversation::query()->findOrFail($conversationId);

        return $conversation->isGroup()
            ? $this->groupConversationForUser($conversationId, $user)
            : $this->conversationForUser($conversationId, $user);
    }

    private function teamConversationForAdmin(int|string $conversationId, User $user): Conversation
    {
        abort_unless($user->isAdmin(), 404);

        return Conversation::query()->where('type', Conversation::TYPE_DIRECT)
            ->whereHas('userOne', fn (Builder $participant) => $participant->where('role', 'collaborator'))
            ->whereHas('userTwo', fn (Builder $participant) => $participant->where('role', 'collaborator'))
            ->with(['userOne:id,name,role', 'userTwo:id,name,role'])
            ->findOrFail($conversationId);
    }

    private function readerView(Request $request, User $user): string
    {
        $data = $request->validate([
            'view' => $this->viewRules($user),
        ]);

        return $data['view'] ?? 'mine';
    }

    private function viewRules(User $user): array
    {
        return $user->isAdmin()
            ? ['nullable', Rule::in(['mine', 'team', 'groups'])]
            : ['nullable', Rule::in(['mine', 'groups'])];
    }

    private function messageForUser(int|string $messageId, User $user): Message
    {
        $message = Message::query()->visibleTo($user)->with('conversation')->findOrFail($messageId);
        $conversation = $message->conversation;
        abort_unless($conversation, 404);

        if ($conversation->isGroup()) {
            $this->groupConversationForUser($conversation->id, $user);
        } else {
            $this->conversationForUser($conversation->id, $user);
        }

        return $message;
    }

    private function messageForReader(int|string $messageId, User $user, string $view): Message
    {
        if ($view !== 'team') {
            return $this->messageForUser($messageId, $user);
        }

        $message = Message::query()->findOrFail($messageId);
        $conversation = $this->teamConversationForAdmin($message->conversation_id, $user);

        return $this->visibleMessages($conversation, $user)->findOrFail($messageId);
    }

    private function logTeamConversationConsultation(Request $request, Conversation $conversation, string $action): void
    {
        Log::info('Administrator consulted a team message conversation.', [
            'admin_id' => $request->user()->id,
            'conversation_id' => $conversation->id,
            'action' => $action,
            'ip' => $request->ip(),
        ]);
    }

    private function visibleMessages(Conversation $conversation, User $user): Builder
    {
        return $conversation->messages()->visibleTo($user)->getQuery();
    }

    private function markConversationAsRead(Conversation $conversation, User $user): void
    {
        $conversation->messages()->where('sender_id', '<>', $user->id)
            ->whereNull('read_at')
            ->whereNull('deleted_for_everyone_at')
            ->whereDoesntHave('hiddenBy', fn (Builder $users) => $users->where('users.id', $user->id))
            ->update(['read_at' => now()]);
    }

    private function markGroupAsRead(Conversation $conversation, User $user): void
    {
        if ($conversation->members()->where('users.id', $user->id)->exists()) {
            $conversation->members()->updateExistingPivot($user->id, [
                'last_read_message_id' => $conversation->messages()->max('id'),
            ]);
        }
    }

    /** @return array<int, array<string, mixed>> */
    private function conversationSummaries(User $user, string $view = 'mine'): array
    {
        $teamView = $view === 'team';
        $groupView = $view === 'groups';
        abort_unless(! $teamView || $user->isAdmin(), 403);

        $query = Conversation::query();
        if ($groupView) {
            $query->where('type', Conversation::TYPE_GROUP)
                ->when(! $user->isAdmin(), fn (Builder $groups) => $groups->whereHas('members', fn (Builder $members) => $members->where('users.id', $user->id)))
                ->with(['members:id,name,role']);
        } elseif ($teamView) {
            $query->where('type', Conversation::TYPE_DIRECT)
                ->with(['userOne:id,name,role', 'userTwo:id,name,role'])
                ->whereHas('userOne', fn (Builder $users) => $users->where('role', 'collaborator'))
                ->whereHas('userTwo', fn (Builder $users) => $users->where('role', 'collaborator'));
        } else {
            $query->with(['userOne:id,name,role', 'userTwo:id,name,role'])
                ->forParticipant($user);
        }

        if ($groupView) {
            $conversations = $query->get();
            $unreadCounts = $this->groupUnreadCounts($conversations->modelKeys(), $user);
            $conversations->each(fn (Conversation $conversation) => $conversation->setAttribute('unread_count', $unreadCounts[$conversation->id] ?? 0));
        } else {
            $conversations = $query->withCount(['messages as unread_count' => fn (Builder $messages) => $messages
                ->when(! $teamView, fn (Builder $scope) => $scope->where('sender_id', '<>', $user->id))
                ->whereNull('read_at')
                ->whereNull('deleted_for_everyone_at')
                ->when(! $teamView, fn (Builder $scope) => $scope->whereDoesntHave('hiddenBy', fn (Builder $users) => $users->where('users.id', $user->id)))])
                ->get();
        }

        $latestMessageIds = Message::query()->visibleTo($user)
            ->whereIn('conversation_id', $conversations->modelKeys())
            ->selectRaw('MAX(id)')
            ->groupBy('conversation_id');
        $latestMessages = Message::query()->whereIn('id', $latestMessageIds)->with('sender:id,name')->get()->keyBy('conversation_id');

        return $conversations
            ->sortByDesc(fn (Conversation $conversation) => $latestMessages->get($conversation->id)?->created_at ?? $conversation->updated_at)
            ->values()
            ->map(function (Conversation $conversation) use ($user, $latestMessages, $teamView, $groupView, $view) {
                $latest = $latestMessages->get($conversation->id);
                $participants = $groupView
                    ? $conversation->members->map(fn (User $member) => $this->participantData($member))->all()
                    : ($teamView ? [
                        $this->participantData($conversation->userOne),
                        $this->participantData($conversation->userTwo),
                    ] : []);

                return [
                    'id' => $conversation->id,
                    'type' => $conversation->type,
                    'view' => $view,
                    'name' => $groupView ? $conversation->name : null,
                    'created_by' => $groupView ? $conversation->created_by : null,
                    'can_manage' => $groupView ? $this->canManageGroup($conversation, $user) : false,
                    'is_member' => $groupView && $conversation->members->contains(fn (User $member) => (int) $member->id === (int) $user->id),
                    'photo_url' => $groupView && $conversation->photo_path
                        ? route('messages.groups.photo', $conversation).'?v='.$conversation->updated_at?->getTimestamp()
                        : null,
                    'participant' => $teamView || $groupView ? null : $this->otherParticipant($conversation, $user),
                    'participants' => $participants,
                    'unread_count' => (int) $conversation->unread_count,
                    'latest_message' => $user->isAdmin() || ! $latest ? null : [
                        'body' => $latest->body ?? ($latest->sticker_key ? 'Autocollant' : null),
                        'attachment_name' => $latest->attachment_name,
                        'sender_name' => $groupView ? ($latest->sender?->name ?? 'Membre') : null,
                        'created_at' => $latest->created_at?->toIso8601String(),
                    ],
                ];
            })->all();
    }

    /**
     * @param  array<int, int|string>  $conversationIds
     * @return array<int, int>
     */
    private function groupUnreadCounts(array $conversationIds, User $user): array
    {
        if ($conversationIds === []) {
            return [];
        }

        return DB::table('messages as group_messages')
            ->join('conversation_participants as participants', 'participants.conversation_id', '=', 'group_messages.conversation_id')
            ->whereIn('group_messages.conversation_id', $conversationIds)
            ->where('participants.user_id', $user->id)
            ->where('group_messages.sender_id', '<>', $user->id)
            ->whereNull('group_messages.deleted_for_everyone_at')
            ->where(fn ($query) => $query->whereNull('participants.last_read_message_id')
                ->orWhereColumn('group_messages.id', '>', 'participants.last_read_message_id'))
            ->whereNotExists(fn ($query) => $query->selectRaw('1')
                ->from('message_user_deletions')
                ->whereColumn('message_user_deletions.message_id', 'group_messages.id')
                ->where('message_user_deletions.user_id', $user->id))
            ->groupBy('group_messages.conversation_id')
            ->selectRaw('group_messages.conversation_id, COUNT(*) AS unread_count')
            ->pluck('unread_count', 'conversation_id')
            ->map(fn ($count) => (int) $count)
            ->all();
    }

    /** @return array<int, array<string, int|string|null>> */
    private function conversationParticipants(Conversation $conversation): array
    {
        if ($conversation->isGroup()) {
            return $conversation->members->map(fn (User $member) => $this->participantData($member))->filter()->values()->all();
        }

        return [
            $this->participantData($conversation->userOne),
            $this->participantData($conversation->userTwo),
        ];
    }

    /** @return array<string, mixed> */
    private function groupPayload(Conversation $group, User $user): array
    {
        return [
            'id' => $group->id,
            'name' => $group->name,
            'photo_url' => $group->photo_path ? route('messages.groups.photo', $group).'?v='.$group->updated_at?->getTimestamp() : null,
            'member_count' => $group->members->count(),
            'created_by' => $group->created_by,
            'can_manage' => $this->canManageGroup($group, $user),
            'is_member' => $group->members->contains(fn (User $member) => (int) $member->id === (int) $user->id),
        ];
    }

    /** @return array<string, int|string>|null */
    private function otherParticipant(Conversation $conversation, User $user): ?array
    {
        $participant = (int) $conversation->user_one_id === (int) $user->id
            ? $conversation->userTwo
            : $conversation->userOne;

        return $this->participantData($participant);
    }

    /** @return array{id: int, name: string, role: string}|null */
    private function participantData(?User $participant): ?array
    {
        return $participant ? [
            'id' => $participant->id,
            'name' => $participant->name,
            'role' => $participant->role,
        ] : null;
    }

    /** @return array<string, mixed> */
    private function messagePayload(Message $message, User $user, string $view = 'mine'): array
    {
        $deleted = $message->deleted_for_everyone_at !== null;
        $replyTo = $message->replyTo;
        if ($replyTo && $replyTo->relationLoaded('hiddenBy') && $replyTo->hiddenBy->contains('id', $user->id)) {
            $replyTo = null;
        }
        $mime = $message->attachment_mime;
        $attachmentRouteParameters = $view === 'team'
            ? ['message' => $message->id, 'view' => 'team']
            : $message->id;
        $canPreview = $mime === 'application/pdf'
            || in_array($mime, ['image/jpeg', 'image/png', 'image/gif', 'image/webp'], true);

        return [
            'id' => $message->id,
            'sender_id' => $message->sender_id,
            'sender_name' => $message->sender?->name ?? 'Compte supprimé',
            'is_mine' => (int) $message->sender_id === (int) $user->id,
            'type' => $message->type ?? 'text',
            'sticker_key' => $deleted ? null : $message->sticker_key,
            'body' => $deleted ? null : $message->body,
            'reply_to' => $replyTo ? [
                'id' => $replyTo->id,
                'sender_name' => $replyTo->sender?->name ?? 'Compte supprimé',
                'body' => $replyTo->deleted_for_everyone_at ? 'Message supprimé' : ($replyTo->body ?? $replyTo->attachment_name ?? ($replyTo->sticker_key ? 'Autocollant' : 'Message')),
            ] : null,
            'edited_at' => $message->edited_at?->toIso8601String(),
            'attachment_name' => $deleted ? null : $message->attachment_name,
            'attachment_mime' => $deleted ? null : $mime,
            'attachment_size' => $deleted ? null : $message->attachment_size,
            'attachment_preview_url' => ! $deleted && $message->attachment_path && $canPreview ? route('messages.attachment', $attachmentRouteParameters) : null,
            'attachment_download_url' => ! $deleted && $message->attachment_path ? route('messages.download', $attachmentRouteParameters) : null,
            'read_at' => $message->read_at?->toIso8601String(),
            'reactions' => $this->reactionPayload($message, $user),
            'deleted_for_everyone' => $deleted,
            'created_at' => $message->created_at?->toIso8601String(),
        ];
    }

    /** @return array<int, array{emoji: string, count: int, reacted_by_me: bool}> */
    private function reactionPayload(Message $message, User $user): array
    {
        if ($message->deleted_for_everyone_at !== null || ! $message->relationLoaded('reactions')) {
            return [];
        }

        return $message->reactions->groupBy('emoji')->map(fn ($reactions, $emoji) => [
            'emoji' => $emoji,
            'count' => $reactions->count(),
            'reacted_by_me' => $reactions->contains(fn (MessageReaction $reaction) => (int) $reaction->user_id === (int) $user->id),
        ])->values()->all();
    }

    private function safeOriginalName(string $name): string
    {
        $name = basename(str_replace('\\', '/', $name));
        $name = Str::of($name)->replaceMatches('/[^\pL\pN._ -]+/u', '_')->trim()->toString();

        return mb_substr($name !== '' ? $name : 'piece-jointe', 0, 180);
    }
}
