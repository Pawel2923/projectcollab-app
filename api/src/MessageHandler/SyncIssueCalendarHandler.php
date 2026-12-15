<?php

namespace App\MessageHandler;

use App\Message\SyncIssueCalendarMessage;
use App\Service\Calendar\CalendarSyncOrchestrator;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final readonly class SyncIssueCalendarHandler
{
    public function __construct(
        private CalendarSyncOrchestrator $orchestrator,
    ) {
    }

    public function __invoke(SyncIssueCalendarMessage $message): void
    {
        $this->orchestrator->reconcileIssue(
            issueId: $message->getIssueId(),
            projectId: $message->getProjectId(),
        );
    }
}
