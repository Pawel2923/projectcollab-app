<?php

namespace App\Message;

readonly class SyncProjectCalendarMessage
{
    public function __construct(
        private int $userId,
        private int $projectId,
        private string $provider,
        private bool $isManual = false,
    ) {
    }

    public function getUserId(): int
    {
        return $this->userId;
    }

    public function getProjectId(): int
    {
        return $this->projectId;
    }

    public function getProvider(): string
    {
        return $this->provider;
    }

    public function isManual(): bool
    {
        return $this->isManual;
    }
}
