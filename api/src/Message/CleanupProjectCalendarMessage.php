<?php

namespace App\Message;

readonly class CleanupProjectCalendarMessage
{
    public function __construct(
        private int $userId,
        private int $projectId,
        private ?string $provider = null,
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

    public function getProvider(): ?string
    {
        return $this->provider;
    }
}
