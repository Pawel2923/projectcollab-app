<?php

namespace App\Security\OAuth;

use App\DTO\Auth\OAuthUserdata;

final readonly class OAuthExchangedIdentity
{
    public function __construct(
        public OAuthUserdata $userData,
        public bool $isEmailVerified,
        public string $accessToken,
        public ?string $refreshToken,
        public ?int $expiresAt,
    ) {
    }
}
