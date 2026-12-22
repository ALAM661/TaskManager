<?php

namespace App\Services\Copilot;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class OpenAiClient
{
    public function isConfigured(): bool
    {
        return filled(config('services.openai.api_key'));
    }

    /**
     * @param  array<int, array<string, mixed>>  $messages
     * @param  array<int, array<string, mixed>>  $tools
     * @return array<string, mixed>
     *
     * @throws CopilotException
     */
    public function chat(array $messages, array $tools): array
    {
        $apiKey = trim((string) config('services.openai.api_key'));

        if ($apiKey === '') {
            throw new CopilotException("La clé API OpenAI n'est pas configurée.", 503);
        }

        $timeout = max(1, (int) config('services.openai.timeout', 60));
        $baseUrl = rtrim((string) config('services.openai.base_url', 'https://api.openai.com/v1'), '/');
        $payload = [
            'model' => (string) config('services.openai.model', 'gpt-4.1-mini'),
            'messages' => $messages,
            'temperature' => 0.2,
        ];

        if ($tools !== []) {
            $payload['tools'] = $tools;
            $payload['tool_choice'] = 'auto';
        }

        try {
            $response = Http::withToken($apiKey)
                ->acceptJson()
                ->asJson()
                ->timeout($timeout)
                ->connectTimeout(min(15, $timeout))
                ->post($baseUrl.'/chat/completions', $payload);
        } catch (ConnectionException $exception) {
            $detail = $this->redact($exception->getMessage(), $apiKey);
            Log::warning('Carrez Copilot : échec de connexion à OpenAI.', ['detail' => Str::limit($detail, 300)]);

            $isTimeout = str_contains(strtolower($detail), 'timed out') || str_contains($detail, 'cURL error 28');
            $message = $isTimeout
                ? "OpenAI n'a pas répondu dans le délai imparti ({$timeout} s). Veuillez réessayer."
                : 'Impossible de joindre le service OpenAI. Vérifiez la connexion réseau puis réessayez.';

            throw new CopilotException($message, 504);
        } catch (\Throwable $exception) {
            $detail = $this->redact($exception->getMessage(), $apiKey);
            Log::error('Carrez Copilot : erreur lors de l’appel OpenAI.', ['detail' => Str::limit($detail, 300)]);

            throw new CopilotException('Une erreur est survenue lors de la communication avec OpenAI.', 502);
        }

        if ($response->failed()) {
            $status = $response->status();
            $providerMessage = (string) data_get($response->json(), 'error.message', '');
            Log::warning('Carrez Copilot : erreur API OpenAI.', [
                'status' => $status,
                'provider_message' => Str::limit($this->redact($providerMessage, $apiKey), 300),
            ]);

            throw new CopilotException($this->publicMessageForStatus($status, $providerMessage), $status === 429 ? 429 : 502);
        }

        $message = data_get($response->json(), 'choices.0.message');

        if (! is_array($message)) {
            throw new CopilotException("La réponse d'OpenAI est invalide ou vide.", 502);
        }

        return $message;
    }

    private function publicMessageForStatus(int $status, string $providerMessage = ''): string
    {
        if (in_array($status, [401, 403], true)) {
            return 'La clé API OpenAI est invalide ou ne dispose pas des autorisations nécessaires.';
        }

        if ($status === 429) {
            return 'La limite de requêtes OpenAI est atteinte. Veuillez réessayer dans quelques instants.';
        }

        if ($status === 404) {
            return str_contains(strtolower($providerMessage), 'model')
                ? 'Le modèle OpenAI configuré est introuvable.'
                : 'Le service OpenAI est introuvable. Vérifiez la configuration.';
        }

        if ($status === 400) {
            return 'La requête envoyée à OpenAI est invalide. Veuillez reformuler votre demande.';
        }

        if ($status >= 500) {
            return 'Le service OpenAI est temporairement indisponible. Veuillez réessayer plus tard.';
        }

        return "Une erreur est survenue lors de l'appel à OpenAI.";
    }

    private function redact(string $value, string $apiKey): string
    {
        if ($apiKey !== '') {
            $value = str_replace($apiKey, '[REDACTED]', $value);
        }

        return (string) preg_replace('/sk-[A-Za-z0-9_\-]+/', '[REDACTED]', $value);
    }
}
