<?php

namespace App\Exception;

use Symfony\Component\Security\Core\Exception\CustomUserMessageAuthenticationException;
use Throwable;

final class OAuthException extends CustomUserMessageAuthenticationException
{
    public const string ERROR_CONFIGURATION = 'Configuration';
    public const string ERROR_ACCESS_DENIED = 'AccessDenied';
    public const string ERROR_CALLBACK = 'OAuthCallback';
    public const string ERROR_ALREADY_LINKED = 'AccountAlreadyLinked';

    public function __construct(
        private readonly string $errorCode,
        string $message,
        ?Throwable $previous = null,
    ) {
        parent::__construct($message, [], 0, $previous);
    }

    public static function configuration(string $message = 'OAuth provider is not configured', ?Throwable $previous = null): self
    {
        return new self(self::ERROR_CONFIGURATION, $message, $previous);
    }

    public static function accessDenied(string $message = 'OAuth access was denied', ?Throwable $previous = null): self
    {
        return new self(self::ERROR_ACCESS_DENIED, $message, $previous);
    }

    public static function callbackFailed(string $message = 'OAuth callback failed', ?Throwable $previous = null): self
    {
        return new self(self::ERROR_CALLBACK, $message, $previous);
    }

    public static function alreadyLinked(string $message = 'OAuth account is already linked to another user', ?Throwable $previous = null): self
    {
        return new self(self::ERROR_ALREADY_LINKED, $message, $previous);
    }

    public function getErrorCode(): string
    {
        return $this->errorCode;
    }
}
