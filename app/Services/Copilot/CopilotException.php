<?php

namespace App\Services\Copilot;

use RuntimeException;

class CopilotException extends RuntimeException
{
    public function __construct(string $message, private readonly int $status = 502)
    {
        parent::__construct($message);
    }

    public function status(): int
    {
        return $this->status;
    }
}
