<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\Copilot\CopilotTools;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request as ClientRequest;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CopilotTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config([
            'services.openai.api_key' => 'sk-test-secret-key-123456',
            'services.openai.model' => 'gpt-4.1-mini',
            'services.openai.timeout' => 30,
            'services.openai.base_url' => 'https://api.openai.com/v1',
            'services.copilot.enabled' => true,
        ]);
    }

    public function test_copilot_page_requires_authentication_and_lists_only_own_conversations(): void
    {
        $this->get(route('copilot.index'))->assertRedirect(route('login'));

        $user = User::factory()->create(['role' => 'collaborator', 'name' => 'Alice Martin']);
        $other = User::factory()->create(['role' => 'collaborator']);
        $own = $user->copilotConversations()->create(['title' => 'Ma conversation']);
        $own->messages()->create(['role' => 'user', 'content' => 'Bonjour']);
        $foreign = $other->copilotConversations()->create(['title' => 'Conversation privée']);
        $foreign->messages()->create(['role' => 'user', 'content' => 'Secret']);

        $this->actingAs($user)->get(route('copilot.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Copilot/Index')
                ->where('copilot.enabled', true)
                ->where('copilot.configured', true)
                ->has('conversations', 1)
                ->where('conversations.0.title', 'Ma conversation')
                ->where('activeConversation', null)
                ->has('suggestions', 4)
                ->where('suggestions.0.label', 'Générer mon rapport')
                ->where('suggestions.1.label', 'Mes tâches en retard')
                ->where('suggestions.2.label', 'Mes priorités du jour')
                ->where('suggestions.3.label', 'Avancement des projets'));

        $this->actingAs($user)
            ->get(route('copilot.index', ['conversation' => $own->id]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('activeConversation.id', $own->id)
                ->has('activeConversation.messages', 1)
                ->where('activeConversation.messages.0.content', 'Bonjour'));

        $this->actingAs($user)
            ->get(route('copilot.index', ['conversation' => $foreign->id]))
            ->assertForbidden();
    }

    public function test_copilot_reports_disabled_and_missing_configuration_without_calling_openai(): void
    {
        $user = User::factory()->create();
        Http::fake();

        config(['services.copilot.enabled' => false]);
        $this->actingAs($user)->postJson(route('copilot.chat'), ['message' => 'Bonjour'])
            ->assertStatus(503)
            ->assertJsonPath('message', 'Carrez Copilot est temporairement désactivé.');

        config(['services.copilot.enabled' => true, 'services.openai.api_key' => null]);
        $this->actingAs($user)->postJson(route('copilot.chat'), ['message' => 'Bonjour'])
            ->assertStatus(503)
            ->assertJsonPath('message', "Carrez Copilot n'est pas configuré : la clé OPENAI_API_KEY est absente.");

        Http::assertNothingSent();
        $this->assertDatabaseCount('copilot_conversations', 0);
        $this->assertDatabaseCount('copilot_messages', 0);
    }

    public function test_chat_persists_conversation_and_returns_assistant_reply(): void
    {
        $user = User::factory()->create(['role' => 'collaborator', 'name' => 'Alice Martin']);

        $capturedRequests = [];
        Http::fake(function (ClientRequest $request) use (&$capturedRequests) {
            $capturedRequests[] = $request->data();

            return count($capturedRequests) === 1
                ? Http::response([
                    'choices' => [[
                        'message' => [
                            'role' => 'assistant',
                            'content' => '**Bonjour Alice**, je suis prêt à vous aider.',
                        ],
                    ]],
                ], 200)
                : Http::response([
                    'choices' => [['message' => ['role' => 'assistant', 'content' => 'Deuxième réponse.']]],
                ], 200);
        });

        $response = $this->actingAs($user)->postJson(route('copilot.chat'), [
            'message' => 'Bonjour, que peux-tu faire ?',
        ]);

        $response->assertOk()
            ->assertJsonPath('conversation.title', 'Bonjour, que peux-tu faire ?')
            ->assertJsonPath('user_message.role', 'user')
            ->assertJsonPath('user_message.content', 'Bonjour, que peux-tu faire ?')
            ->assertJsonPath('assistant_message.role', 'assistant')
            ->assertJsonPath('assistant_message.content', '**Bonjour Alice**, je suis prêt à vous aider.');

        $conversationId = $response->json('conversation.id');
        $this->assertNotNull($conversationId);
        $this->assertDatabaseHas('copilot_conversations', [
            'id' => $conversationId,
            'user_id' => $user->id,
            'title' => 'Bonjour, que peux-tu faire ?',
        ]);
        $this->assertDatabaseHas('copilot_messages', [
            'copilot_conversation_id' => $conversationId,
            'role' => 'user',
            'content' => 'Bonjour, que peux-tu faire ?',
        ]);
        $this->assertDatabaseHas('copilot_messages', [
            'copilot_conversation_id' => $conversationId,
            'role' => 'assistant',
            'content' => '**Bonjour Alice**, je suis prêt à vous aider.',
        ]);

        Http::assertSent(function (ClientRequest $request) {
            $data = $request->data();

            return $request->url() === 'https://api.openai.com/v1/chat/completions'
                && $request->hasHeader('Authorization', 'Bearer sk-test-secret-key-123456')
                && ($data['model'] ?? null) === 'gpt-4.1-mini'
                && ($data['messages'][0]['role'] ?? null) === 'system'
                && str_contains($data['messages'][0]['content'] ?? '', 'Alice Martin')
                && ($data['messages'][1]['role'] ?? null) === 'user'
                && count($data['tools'] ?? []) === 4
                && ($data['tool_choice'] ?? null) === 'auto';
        });

        $firstRequest = $capturedRequests[0] ?? null;
        $this->assertNotNull($firstRequest);
        $this->assertSame('gpt-4.1-mini', $firstRequest['model'] ?? null);
        $this->assertSame('system', $firstRequest['messages'][0]['role'] ?? null);
        $this->assertStringContainsString('Alice Martin', $firstRequest['messages'][0]['content'] ?? '');
        $this->assertSame('user', $firstRequest['messages'][1]['role'] ?? null);
        $this->assertCount(4, $firstRequest['tools'] ?? []);
        $this->assertSame('auto', $firstRequest['tool_choice'] ?? null);

        $this->actingAs($user)->postJson(route('copilot.chat'), [
            'message' => 'Une question complémentaire',
            'conversation_id' => $conversationId,
        ])->assertOk()->assertJsonPath('conversation.id', $conversationId);

        $this->assertDatabaseCount('copilot_conversations', 1);
        $this->assertDatabaseCount('copilot_messages', 4);
        $secondRequest = $capturedRequests[1] ?? null;
        $this->assertNotNull($secondRequest);
        $this->assertSame(['system', 'user', 'assistant', 'user'], array_column($secondRequest['messages'], 'role'));
        $this->assertSame('Une question complémentaire', $secondRequest['messages'][3]['content']);
    }

    public function test_function_calling_uses_real_scoped_task_data(): void
    {
        $alice = User::factory()->create(['role' => 'collaborator', 'name' => 'Alice Martin']);
        $bob = User::factory()->create(['role' => 'collaborator', 'name' => 'Bob Durand']);

        $alice->tasks()->create([
            'title' => 'Tâche Alice en retard',
            'status' => 'in_progress',
            'priority' => 'urgent',
            'due_date' => now()->subDay()->toDateString(),
        ]);
        $alice->tasks()->create([
            'title' => 'Tâche Alice sans échéance',
            'status' => 'todo',
            'priority' => 'normal',
        ]);
        $bob->tasks()->create([
            'title' => 'Tâche secrète de Bob',
            'status' => 'todo',
            'priority' => 'urgent',
            'due_date' => now()->subDays(3)->toDateString(),
        ]);

        Http::fakeSequence()
            ->push([
                'choices' => [[
                    'message' => [
                        'role' => 'assistant',
                        'content' => null,
                        'tool_calls' => [[
                            'id' => 'call_overdue_1',
                            'type' => 'function',
                            'function' => [
                                'name' => 'get_tasks',
                                'arguments' => json_encode(['overdue' => true]),
                            ],
                        ]],
                    ],
                ]],
            ], 200)
            ->push([
                'choices' => [[
                    'message' => [
                        'role' => 'assistant',
                        'content' => 'Vous avez **1 tâche en retard** : Tâche Alice en retard.',
                    ],
                ]],
            ], 200);

        $response = $this->actingAs($alice)->postJson(route('copilot.chat'), [
            'message' => 'Quelles sont mes tâches en retard ?',
        ]);

        $response->assertOk()
            ->assertJsonPath('assistant_message.content', 'Vous avez **1 tâche en retard** : Tâche Alice en retard.');

        Http::assertSentCount(2);
        Http::assertSent(function (ClientRequest $request) {
            $messages = $request->data()['messages'] ?? [];
            $toolMessages = array_values(array_filter($messages, fn (array $message) => ($message['role'] ?? null) === 'tool'));

            if (count($toolMessages) !== 1 || ($toolMessages[0]['tool_call_id'] ?? null) !== 'call_overdue_1') {
                return false;
            }

            $payload = json_decode($toolMessages[0]['content'], true);

            return ($payload['scope'] ?? null) === 'personal'
                && ($payload['total'] ?? null) === 1
                && ($payload['tasks'][0]['title'] ?? null) === 'Tâche Alice en retard'
                && ! str_contains($toolMessages[0]['content'], 'Tâche secrète de Bob');
        });
    }

    public function test_function_calling_can_generate_reports(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'name' => 'Admin Carrez']);
        $collaborator = User::factory()->create(['role' => 'collaborator', 'name' => 'Alice Martin']);
        $collaborator->tasks()->create([
            'title' => 'Tâche en retard',
            'status' => 'todo',
            'priority' => 'high',
            'due_date' => now()->subDay()->toDateString(),
        ]);
        $collaborator->tasks()->create([
            'title' => 'Tâche terminée',
            'status' => 'done',
            'priority' => 'normal',
            'completed_at' => now(),
        ]);

        Http::fakeSequence()
            ->push([
                'choices' => [[
                    'message' => [
                        'role' => 'assistant',
                        'content' => null,
                        'tool_calls' => [[
                            'id' => 'call_report_1',
                            'type' => 'function',
                            'function' => [
                                'name' => 'generate_report',
                                'arguments' => json_encode(['period' => 'monthly']),
                            ],
                        ]],
                    ],
                ]],
            ], 200)
            ->push([
                'choices' => [[
                    'message' => [
                        'role' => 'assistant',
                        'content' => "## Rapport mensuel\n\n- 2 tâches suivies\n- 1 tâche en retard",
                    ],
                ]],
            ], 200);

        $this->actingAs($admin)->postJson(route('copilot.chat'), [
            'message' => 'Génère mon rapport mensuel.',
        ])->assertOk()->assertJsonPath('assistant_message.content', "## Rapport mensuel\n\n- 2 tâches suivies\n- 1 tâche en retard");

        Http::assertSent(function (ClientRequest $request) {
            $messages = $request->data()['messages'] ?? [];
            $toolMessages = array_values(array_filter($messages, fn (array $message) => ($message['role'] ?? null) === 'tool'));

            if (count($toolMessages) !== 1) {
                return false;
            }

            $payload = json_decode($toolMessages[0]['content'], true);

            return ($payload['period'] ?? null) === 'monthly'
                && ($payload['scope'] ?? null) === 'organization'
                && ($payload['summary']['total_tasks'] ?? null) === 2
                && ($payload['summary']['overdue_tasks'] ?? null) === 1
                && count($payload['team'] ?? []) >= 2;
        });
    }

    public function test_copilot_tools_respect_roles_permissions_and_report_periods(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'name' => 'Admin Carrez']);
        $alice = User::factory()->create(['role' => 'collaborator', 'name' => 'Alice Martin']);
        $bob = User::factory()->create(['role' => 'collaborator', 'name' => 'Bob Durand']);

        $aliceProject = $alice->projects()->create(['name' => 'Projet Alice', 'start_date' => now()->subMonth()->toDateString()]);
        $bobProject = $bob->projects()->create(['name' => 'Projet Bob', 'start_date' => now()->subMonth()->toDateString()]);
        $adminProject = $admin->projects()->create(['name' => 'Projet Admin', 'start_date' => now()->subMonth()->toDateString()]);

        $alice->tasks()->create([
            'project_id' => $aliceProject->id,
            'title' => 'Alice en retard',
            'status' => 'todo',
            'priority' => 'high',
            'due_date' => now()->subDay()->toDateString(),
        ]);
        $alice->tasks()->create([
            'project_id' => $aliceProject->id,
            'title' => 'Alice terminée',
            'status' => 'done',
            'priority' => 'normal',
            'completed_at' => now(),
        ]);
        $bob->tasks()->create([
            'project_id' => $bobProject->id,
            'title' => 'Bob urgente',
            'status' => 'in_progress',
            'priority' => 'urgent',
            'due_date' => now()->subDays(2)->toDateString(),
        ]);
        $admin->tasks()->create([
            'project_id' => $adminProject->id,
            'title' => 'Admin tâche',
            'status' => 'todo',
            'priority' => 'normal',
        ]);

        $aliceTools = new CopilotTools($alice);
        $aliceTasks = $aliceTools->execute('get_tasks', []);
        $this->assertSame(2, $aliceTasks['total']);
        $this->assertSame('personal', $aliceTasks['scope']);
        $this->assertEqualsCanonicalizing(
            ['Alice en retard', 'Alice terminée'],
            collect($aliceTasks['tasks'])->pluck('title')->all(),
        );
        $this->assertNotContains('Bob urgente', collect($aliceTasks['tasks'])->pluck('title'));
        $this->assertNotContains('Admin tâche', collect($aliceTasks['tasks'])->pluck('title'));

        $aliceProjects = $aliceTools->execute('get_projects', []);
        $this->assertSame(2, $aliceProjects['count']);
        $this->assertEqualsCanonicalizing(['Projet Alice', 'Projet Admin'], collect($aliceProjects['projects'])->pluck('name')->all());
        $this->assertNotContains('Projet Bob', collect($aliceProjects['projects'])->pluck('name'));
        $aliceProjectData = collect($aliceProjects['projects'])->firstWhere('name', 'Projet Alice');
        $this->assertSame(2, $aliceProjectData['stats']['total']);
        $this->assertSame(1, $aliceProjectData['stats']['done']);
        $this->assertSame(50, $aliceProjectData['stats']['progress']);

        $foreignProjectTasks = $aliceTools->execute('get_tasks', ['project_id' => $bobProject->id]);
        $this->assertSame(0, $foreignProjectTasks['total']);

        $adminTools = new CopilotTools($admin);
        $adminTasks = $adminTools->execute('get_tasks', []);
        $this->assertSame(4, $adminTasks['total']);
        $this->assertSame('organization', $adminTasks['scope']);
        $this->assertContains('Bob urgente', collect($adminTasks['tasks'])->pluck('title'));

        $adminStats = $adminTools->execute('get_statistics', []);
        $this->assertSame('organization', $adminStats['scope']);
        $this->assertSame(4, $adminStats['tasks']['total']);
        $this->assertSame(2, $adminStats['tasks']['overdue']);
        $this->assertArrayHasKey('team', $adminStats);
        $this->assertGreaterThanOrEqual(3, count($adminStats['team']));

        $aliceStats = $aliceTools->execute('get_statistics', []);
        $this->assertSame('personal', $aliceStats['scope']);
        $this->assertSame(2, $aliceStats['tasks']['total']);
        $this->assertSame(1, $aliceStats['tasks']['overdue']);
        $this->assertArrayNotHasKey('team', $aliceStats);

        $daily = $aliceTools->execute('generate_report', ['period' => 'daily']);
        $this->assertSame('daily', $daily['period']);
        $this->assertSame('journalier', $daily['period_label']);
        $this->assertSame(now()->toDateString(), $daily['period_start']);
        $this->assertSame(now()->toDateString(), $daily['period_end']);
        $this->assertSame('personal', $daily['scope']);
        $this->assertSame(1, $daily['summary']['overdue_tasks']);
        $this->assertSame(2, $daily['summary']['total_tasks']);
        $this->assertCount(1, $daily['tasks']['overdue']);
        $this->assertStringContainsString('MySQL', $daily['data_source']);

        $weekly = $aliceTools->execute('generate_report', ['period' => 'weekly']);
        $this->assertSame(CarbonImmutable::today()->startOfWeek(CarbonInterface::MONDAY)->toDateString(), $weekly['period_start']);
        $this->assertSame(CarbonImmutable::today()->endOfWeek(CarbonInterface::SUNDAY)->toDateString(), $weekly['period_end']);

        $monthly = $aliceTools->execute('generate_report', ['period' => 'monthly']);
        $this->assertSame(CarbonImmutable::today()->startOfMonth()->toDateString(), $monthly['period_start']);
        $this->assertSame(CarbonImmutable::today()->endOfMonth()->toDateString(), $monthly['period_end']);

        $invalid = $aliceTools->execute('generate_report', ['period' => 'yearly']);
        $this->assertArrayHasKey('error', $invalid);

        $unknown = $aliceTools->execute('delete_task', ['id' => 1]);
        $this->assertArrayHasKey('error', $unknown);
        $this->assertDatabaseHas('tasks', ['title' => 'Alice en retard']);
    }

    public function test_users_cannot_access_chat_with_or_delete_other_users_conversations(): void
    {
        $owner = User::factory()->create(['role' => 'collaborator']);
        $intruder = User::factory()->create(['role' => 'collaborator']);
        $conversation = $owner->copilotConversations()->create(['title' => 'Conversation privée']);
        $conversation->messages()->create(['role' => 'user', 'content' => 'Contenu privé']);

        Http::fake();

        $this->actingAs($intruder)
            ->getJson(route('copilot.conversations.show', $conversation))
            ->assertForbidden();

        $this->actingAs($intruder)
            ->postJson(route('copilot.chat'), [
                'message' => 'Tentative d’intrusion',
                'conversation_id' => $conversation->id,
            ])
            ->assertForbidden();

        $this->actingAs($intruder)
            ->deleteJson(route('copilot.conversations.destroy', $conversation))
            ->assertForbidden();

        Http::assertNothingSent();
        $this->assertDatabaseHas('copilot_conversations', ['id' => $conversation->id]);

        $this->actingAs($owner)
            ->getJson(route('copilot.conversations.show', $conversation))
            ->assertOk()
            ->assertJsonPath('conversation.messages.0.content', 'Contenu privé');

        $this->actingAs($owner)
            ->deleteJson(route('copilot.conversations.destroy', $conversation))
            ->assertOk()
            ->assertJsonPath('deleted', true);

        $this->assertDatabaseMissing('copilot_conversations', ['id' => $conversation->id]);
        $this->assertDatabaseMissing('copilot_messages', ['copilot_conversation_id' => $conversation->id]);
    }

    public function test_openai_errors_are_handled_gracefully_without_leaking_the_api_key(): void
    {
        $user = User::factory()->create(['role' => 'collaborator']);

        Http::fakeSequence()
            ->push(['error' => ['message' => 'Incorrect API key provided: sk-test-secret-key-123456']], 401)
            ->push(['error' => ['message' => 'Rate limit reached']], 429)
            ->push(['error' => ['message' => 'Server error']], 500)
            ->pushFailedConnection('cURL error 28: Operation timed out');

        $unauthorized = $this->actingAs($user)->postJson(route('copilot.chat'), ['message' => 'Test']);
        $unauthorized->assertStatus(502)
            ->assertJsonPath('message', 'La clé API OpenAI est invalide ou ne dispose pas des autorisations nécessaires.');
        $this->assertStringNotContainsString('sk-test-secret-key-123456', $unauthorized->getContent());
        $this->assertDatabaseCount('copilot_conversations', 0);

        $this->actingAs($user)->postJson(route('copilot.chat'), ['message' => 'Test'])
            ->assertStatus(429)
            ->assertJsonPath('message', 'La limite de requêtes OpenAI est atteinte. Veuillez réessayer dans quelques instants.');

        $this->actingAs($user)->postJson(route('copilot.chat'), ['message' => 'Test'])
            ->assertStatus(502)
            ->assertJsonPath('message', 'Le service OpenAI est temporairement indisponible. Veuillez réessayer plus tard.');

        $timeoutResponse = $this->actingAs($user)->postJson(route('copilot.chat'), ['message' => 'Test']);
        $timeoutResponse->assertStatus(504);
        $this->assertStringContainsString('délai imparti', $timeoutResponse->json('message'));
        $this->assertDatabaseCount('copilot_conversations', 0);
        $this->assertDatabaseCount('copilot_messages', 0);
    }

    public function test_failed_reply_on_existing_conversation_keeps_the_conversation_and_user_message(): void
    {
        $user = User::factory()->create(['role' => 'collaborator']);
        $conversation = $user->copilotConversations()->create(['title' => 'Conversation existante']);

        Http::fake(['*' => Http::response(['error' => ['message' => 'Server error']], 500)]);

        $response = $this->actingAs($user)->postJson(route('copilot.chat'), [
            'message' => 'Nouvelle question',
            'conversation_id' => $conversation->id,
        ]);

        $response->assertStatus(502)
            ->assertJsonPath('conversation.id', $conversation->id)
            ->assertJsonPath('user_message.content', 'Nouvelle question')
            ->assertJsonPath('message', 'Le service OpenAI est temporairement indisponible. Veuillez réessayer plus tard.');

        $this->assertDatabaseCount('copilot_conversations', 1);
        $this->assertDatabaseHas('copilot_messages', [
            'copilot_conversation_id' => $conversation->id,
            'role' => 'user',
            'content' => 'Nouvelle question',
        ]);
    }

    public function test_chat_validation_rejects_empty_or_oversized_messages(): void
    {
        $user = User::factory()->create(['role' => 'collaborator']);
        Http::fake();

        $this->actingAs($user)->postJson(route('copilot.chat'), ['message' => ''])
            ->assertStatus(422)
            ->assertJsonValidationErrors('message');

        $this->actingAs($user)->postJson(route('copilot.chat'), ['message' => str_repeat('a', 4001)])
            ->assertStatus(422)
            ->assertJsonValidationErrors('message');

        Http::assertNothingSent();
    }
}
