<?php

namespace App\MessageHandler;

use App\Message\CleanupProjectCalendarMessage;
use App\Service\Calendar\CalendarSyncOrchestrator;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final readonly class CleanupProjectCalendarHandler
{
    public function __construct(
        private CalendarSyncOrchestrator $orchestrator,
    ) {
    }

    public function __invoke(CleanupProjectCalendarMessage $message): void
    {
        $this->orchestrator->cleanupProject(
            userId: $message->getUserId(),
            projectId: $message->getProjectId(),
            provider: $message->getProvider(),
        );
    }
}
