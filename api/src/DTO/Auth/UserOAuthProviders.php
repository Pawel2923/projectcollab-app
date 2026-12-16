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
        ),
    ],
)]
class UserOAuthProviders
{
    /**
     * @var string[]
     */
    private array $providers = [];

    private ?DateTimeImmutable $lastSyncedAt = null;

    /**
     * @var list<array{provider: string, providerEmail: ?string, needsReauth: bool, lastSyncedAt: ?DateTimeImmutable}>
     */
    private array $connections = [];

    public function getProviders(): array
    {
        return $this->providers;
    }

    public function setProviders(array $providers): void
    {
        $this->providers = $providers;
    }

    public function getLastSyncedAt(): ?DateTimeImmutable
    {
        return $this->lastSyncedAt;
    }

    public function setLastSyncedAt(?DateTimeInterface $lastSyncedAt): void
    {
        $this->lastSyncedAt = UtcDateTime::nullable($lastSyncedAt);
    }

    /**
     * @return list<array{provider: string, providerEmail: ?string, needsReauth: bool, lastSyncedAt: ?DateTimeImmutable}>
     */
    public function getConnections(): array
    {
        return $this->connections;
    }

    /**
     * @param list<array{provider: string, providerEmail: ?string, needsReauth: bool, lastSyncedAt: ?DateTimeImmutable}> $connections
     */
    public function setConnections(array $connections): void
    {
        $this->connections = $connections;
    }
}
