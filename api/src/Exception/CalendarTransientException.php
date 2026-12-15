<?php

namespace App\Exception;

use RuntimeException;
use Throwable;

final class CalendarTransientException extends RuntimeException
{
    public function __construct(
        private readonly string $provider,
        string $message = 'Calendar provider temporarily unavailable',
        int $code = 503,
        ?Throwable $previous = null,
    ) {
        parent::__construct($message, $code, $previous);
    }

    public function getProvider(): string
    {
        return $this->provider;
    }
}
