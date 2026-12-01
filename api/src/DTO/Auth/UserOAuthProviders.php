<?php

namespace App\DTO\Auth;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\OpenApi\Model\Operation;
use App\State\Auth\UserOAuthProvider;
use App\Util\UtcDateTime;
use DateTimeImmutable;
use DateTimeInterface;

#[ApiResource(
    operations: [
        new Get(
            uriTemplate: '/users/me/oauth',
            openapi: new Operation(
                tags: ['User'],
                summary: 'Get user OAuth providers',
                description: 'Get user OAuth providers',

            ),
            provider: UserOAuthProvider::class,
        )
    ],
)]
class UserOAuthProviders
{
    /**
     * @var string[]
     */
    private array $providers = [];

    public function getProviders(): array
    {
        return $this->providers;
    }

    public function setProviders(array $providers): void
    {
        $this->providers = $providers;
    }

    private ?DateTimeImmutable $lastSyncedAt = null;

    public function getLastSyncedAt(): ?DateTimeImmutable
    {
        return $this->lastSyncedAt;
    }

    public function setLastSyncedAt(?DateTimeInterface $lastSyncedAt): void
    {
        $this->lastSyncedAt = UtcDateTime::nullable($lastSyncedAt);
    }
}
