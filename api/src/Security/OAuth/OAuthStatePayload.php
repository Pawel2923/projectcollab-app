<?php

namespace App\Security\OAuth;

final readonly class OAuthStatePayload
{
    public const string MODE_LOGIN = 'login';
    public const string MODE_LINK = 'link';

    public function __construct(
        public string $provider,
        public string $nonce,
        public string $redirectUrl,
        public string $origin,
        public int $expiresAt,
        public string $mode = self::MODE_LOGIN,
        public ?int $linkUserId = null,
    ) {
    }

    public function isLinkMode(): bool
    {
        return $this->mode === self::MODE_LINK && $this->linkUserId !== null && $this->linkUserId > 0;
    }
}
