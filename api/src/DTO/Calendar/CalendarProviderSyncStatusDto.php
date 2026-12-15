<?php

namespace App\DTO\Calendar;

use DateTimeImmutable;

final readonly class CalendarProviderSyncStatusDto
{
    public function __construct(
        public string $provider,
        public bool $connected,
        public ?string $providerEmail,
        public bool $needsReauth,
        public bool $autoSyncEnabled,
        public string $scope,
        public string $syncStatus,
        public ?DateTimeImmutable $lastSyncedAt,
        public int $lastSyncedCount,
        public ?string $lastErrorCode,
        public int $syncedEventCount,
    ) {
    }
}
