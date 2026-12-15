<?php

namespace App\Exception;

use RuntimeException;
use Throwable;

final class CalendarReauthRequiredException extends RuntimeException
{
    public function __construct(
        private readonly string $provider,
        string $message = 'Calendar provider authorization expired or revoked',
        ?Throwable $previous = null,
    ) {
        parent::__construct($message, 401, $previous);
    }

    public function getProvider(): string
    {
        return $this->provider;
    }
}
