<?php

namespace App\Services\Copilot;

use App\Models\CopilotConversation;
use App\Models\CopilotMessage;
use App\Models\User;
use Illuminate\Support\Str;

class CopilotService
{
    private const MAX_HISTORY_MESSAGES = 20;

    private const MAX_TOOL_ROUNDS = 6;

    public function __construct(private readonly OpenAiClient $client) {}

    public function isEnabled(): bool
    {
        return (bool) config('services.copilot.enabled', true);
    }

    public function isConfigured(): bool
    {
        return $this->client->isConfigured();
    }

    /**
     * @throws CopilotException
     */
    public function ensureAvailable(): void
    {
        if (! $this->isEnabled()) {
            throw new CopilotException('Carrez Copilot est temporairement désactivé.', 503);
        }

        if (! $this->isConfigured()) {
            throw new CopilotException("Carrez Copilot n'est pas configuré : la clé OPENAI_API_KEY est absente.", 503);
        }
    }

    /**
     * @throws CopilotException
     */
    public function generateReply(User $user, CopilotConversation $conversation): string
    {
        $this->ensureAvailable();

        $tools = new CopilotTools($user);
        $definitions = $tools->definitions();
        $history = $conversation->messages()
            ->whereIn('role', CopilotMessage::ROLES)
            ->orderBy('id')
            ->get()
            ->slice(-self::MAX_HISTORY_MESSAGES)
            ->values();

        $messages = [[
            'role' => 'system',
            'content' => $this->systemPrompt($user),
        ]];

        foreach ($history as $entry) {
            $messages[] = [
                'role' => $entry->role,
                'content' => $entry->content,
            ];
        }

        for ($round = 0; $round < self::MAX_TOOL_ROUNDS; $round++) {
            $assistant = $this->client->chat($messages, $definitions);
            $toolCalls = $assistant['tool_calls'] ?? [];

            if (! is_array($toolCalls) || $toolCalls === []) {
                $content = trim((string) ($assistant['content'] ?? ''));

                if ($content === '') {
                    throw new CopilotException("Carrez Copilot n'a pas pu produire de réponse.", 502);
                }

                return $content;
            }

            $normalizedCalls = [];
            foreach ($toolCalls as $call) {
                $name = is_array($call) ? ($call['function']['name'] ?? null) : null;
                if (! is_string($name) || $name === '') {
                    continue;
                }

                $rawArguments = $call['function']['arguments'] ?? '{}';
                $normalizedCalls[] = [
                    'id' => (string) ($call['id'] ?? 'call_'.Str::random(16)),
                    'type' => 'function',
                    'function' => [
                        'name' => $name,
                        'arguments' => is_string($rawArguments)
                            ? $rawArguments
                            : (string) json_encode($rawArguments, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                    ],
                ];
            }

            if ($normalizedCalls === []) {
                throw new CopilotException("La réponse d'OpenAI contient un appel d'outil invalide.", 502);
            }

            $messages[] = [
                'role' => 'assistant',
                'content' => ($assistant['content'] ?? null) ?: null,
                'tool_calls' => $normalizedCalls,
            ];

            foreach ($normalizedCalls as $call) {
                $arguments = json_decode($call['function']['arguments'], true);
                if (! is_array($arguments)) {
                    $arguments = [];
                }

                $result = $tools->execute($call['function']['name'], $arguments);

                $messages[] = [
                    'role' => 'tool',
                    'tool_call_id' => $call['id'],
                    'content' => (string) json_encode($result, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
                ];
            }
        }

        throw new CopilotException("Carrez Copilot n'a pas pu terminer l'analyse dans le nombre d'étapes autorisé.", 502);
    }

    private function systemPrompt(User $user): string
    {
        $role = $user->isAdmin() ? 'Administrateur' : 'Collaborateur';
        $today = now()->toDateString();

        return <<<PROMPT
Tu es « Carrez Copilot », l'assistant IA intégré à Carrez Task Manager.

Contexte utilisateur :
- Nom : {$user->name}
- Rôle : {$role}
- Date du jour : {$today}

Règles obligatoires :
- Réponds toujours en français, de façon claire, professionnelle et concise.
- Tu peux uniquement consulter, analyser et générer des rapports. Tu ne peux jamais créer, modifier, supprimer ou restaurer des tâches, des projets, des utilisateurs ou des rapports. Si on te demande une action d'écriture, explique poliment que cette version est limitée à la consultation, à l'analyse et aux rapports.
- Utilise systématiquement les outils disponibles pour interroger les données réelles de la base MySQL avant de répondre. N'invente jamais de chiffres, de tâches, de projets ou de dates.
- Les outils appliquent automatiquement les permissions de l'utilisateur. Ne demande jamais de contourner ces limites et ne prétends pas accéder à des données non retournées.
- Pour les priorités du jour, appuie-toi sur les tâches en retard, les échéances du jour et les priorités hautes ou urgentes.
- Pour un rapport (journalier, hebdomadaire ou mensuel), appelle l'outil generate_report avec la période adaptée, puis rédige un rapport structuré en Markdown : titre, synthèse, chiffres clés, tâches en retard, échéances de la période, tâches terminées, priorités à venir, avancement des projets, points d'attention et recommandations concrètes.
- Présente les résultats avec des listes courtes, du texte en gras et des tableaux Markdown lorsque c'est utile.
- Ne mentionne pas les noms techniques des outils dans ta réponse finale et ne divulgue jamais de secrets ni de configuration interne.
PROMPT;
    }
}
