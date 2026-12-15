<?php

namespace App\Message;

readonly class SyncIssueCalendarMessage
{
    public function __construct(
        private int $issueId,
        private int $projectId,
    ) {
    }

    public function getIssueId(): int
    {
        return $this->issueId;
    }

    public function getProjectId(): int
    {
        return $this->projectId;
    }
}
