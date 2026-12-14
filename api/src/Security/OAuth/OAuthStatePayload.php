<?php

namespace App\Security\OAuth;

final readonly class OAuthStatePayload
{
    public function __construct(
        public string $provider,
        public string $nonce,
        public string $redirectUrl,
        public string $origin,
        public int $expiresAt,
    ) {
    }
}
