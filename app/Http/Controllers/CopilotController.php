<?php

namespace App\Http\Controllers;

use App\Models\CopilotConversation;
use App\Models\CopilotMessage;
use App\Services\Copilot\CopilotException;
use App\Services\Copilot\CopilotService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class CopilotController extends Controller
{
    public function __construct(private readonly CopilotService $copilot) {}

    public function index(Request $request): Response
    {
        $user = $request->user();
        $conversations = $user->copilotConversations()
            ->withCount('messages')
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->get();

        $activeConversation = null;
        $requestedId = $request->integer('conversation');

        if ($requestedId > 0) {
            $active = $user->copilotConversations()->with('messages')->find($requestedId);
            abort_unless($active, 403);
            $activeConversation = $this->conversationWithMessages($active);
        }

        return Inertia::render('Copilot/Index', [
            'copilot' => [
                'enabled' => $this->copilot->isEnabled(),
                'configured' => $this->copilot->isConfigured(),
            ],
            'conversations' => $conversations->map(fn (CopilotConversation $conversation) => [
                ...$this->conversationPayload($conversation),
                'messages_count' => $conversation->messages_count,
            ])->values(),
            'activeConversation' => $activeConversation,
            'suggestions' => [
                [
                    'label' => 'Générer mon rapport',
                    'prompt' => 'Génère mon rapport hebdomadaire.',
                    'icon' => 'report',
                ],
                [
                    'label' => 'Mes tâches en retard',
                    'prompt' => 'Quelles sont mes tâches en retard ?',
                    'icon' => 'overdue',
                ],
                [
                    'label' => 'Mes priorités du jour',
                    'prompt' => 'Quelles sont mes priorités du jour ?',
                    'icon' => 'priority',
                ],
                [
                    'label' => 'Avancement des projets',
                    'prompt' => 'Quel est l’avancement de mes projets ?',
                    'icon' => 'projects',
                ],
            ],
        ]);
    }

    public function show(Request $request, CopilotConversation $conversation): JsonResponse
    {
        $this->authorizeConversation($request, $conversation);
        $conversation->load('messages');

        return response()->json([
            'conversation' => $this->conversationWithMessages($conversation),
        ]);
    }

    public function chat(Request $request): JsonResponse
    {
        $data = $request->validate([
            'message' => ['required', 'string', 'max:4000'],
            'conversation_id' => ['nullable', 'integer'],
        ]);

        $user = $request->user();

        try {
            $this->copilot->ensureAvailable();
        } catch (CopilotException $exception) {
            return response()->json(['message' => $exception->getMessage()], $exception->status());
        }

        $isNewConversation = false;

        if (! empty($data['conversation_id'])) {
            $conversation = $user->copilotConversations()->find($data['conversation_id']);
            abort_unless($conversation, 403);
        } else {
            $title = Str::limit(preg_replace('/\s+/', ' ', trim($data['message'])) ?? '', 55);
            if ($title === '') {
                $title = 'Nouvelle conversation';
            }
            $conversation = $user->copilotConversations()->create(['title' => $title]);
            $isNewConversation = true;
        }

        $userMessage = $conversation->messages()->create([
            'role' => 'user',
            'content' => trim($data['message']),
        ]);
        $conversation->touch();

        try {
            $reply = $this->copilot->generateReply($user, $conversation);
        } catch (CopilotException $exception) {
            if ($isNewConversation) {
                $conversation->delete();
                Log::warning('Carrez Copilot : échec de génération.', [
                    'user_id' => $user->id,
                    'status' => $exception->status(),
                ]);

                return response()->json(['message' => $exception->getMessage()], $exception->status());
            }

            $conversation->refresh();
            Log::warning('Carrez Copilot : échec de génération.', [
                'user_id' => $user->id,
                'status' => $exception->status(),
            ]);

            return response()->json([
                'message' => $exception->getMessage(),
                'conversation' => $this->conversationPayload($conversation),
                'user_message' => $this->messagePayload($userMessage),
            ], $exception->status());
        } catch (\Throwable $exception) {
            if ($isNewConversation) {
                $conversation->delete();
            }
            Log::error('Carrez Copilot : erreur inattendue.', [
                'user_id' => $user->id,
                'exception' => $exception::class,
            ]);

            return response()->json([
                'message' => 'Une erreur inattendue est survenue avec Carrez Copilot. Veuillez réessayer.',
            ], 500);
        }

        $assistantMessage = $conversation->messages()->create([
            'role' => 'assistant',
            'content' => $reply,
        ]);
        $conversation->touch();

        return response()->json([
            'conversation' => $this->conversationPayload($conversation->fresh()),
            'user_message' => $this->messagePayload($userMessage),
            'assistant_message' => $this->messagePayload($assistantMessage),
        ]);
    }

    public function destroy(Request $request, CopilotConversation $conversation): JsonResponse|RedirectResponse
    {
        $this->authorizeConversation($request, $conversation);
        $conversation->delete();

        if ($request->expectsJson()) {
            return response()->json(['deleted' => true]);
        }

        return back()->with('success', 'Conversation supprimée.');
    }

    private function authorizeConversation(Request $request, CopilotConversation $conversation): void
    {
        abort_unless($conversation->user_id === $request->user()->id, 403);
    }

    /**
     * @return array<string, mixed>
     */
    private function conversationPayload(CopilotConversation $conversation): array
    {
        return [
            'id' => $conversation->id,
            'title' => $conversation->title,
            'created_at' => $conversation->created_at?->toIso8601String(),
            'updated_at' => $conversation->updated_at?->toIso8601String(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function conversationWithMessages(CopilotConversation $conversation): array
    {
        return [
            ...$this->conversationPayload($conversation),
            'messages' => $conversation->messages
                ->map(fn (CopilotMessage $message) => $this->messagePayload($message))
                ->values()
                ->all(),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function messagePayload(CopilotMessage $message): array
    {
        return [
            'id' => $message->id,
            'role' => $message->role,
            'content' => $message->content,
            'created_at' => $message->created_at?->toIso8601String(),
        ];
    }
}
