<?php

namespace App\MessageHandler;

use App\Message\SyncProjectCalendarMessage;
use App\Service\Calendar\CalendarSyncOrchestrator;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
final readonly class SyncProjectCalendarHandler
{
    public function __construct(
        private CalendarSyncOrchestrator $orchestrator,
    ) {
    }

    public function __invoke(SyncProjectCalendarMessage $message): void
    {
        $this->orchestrator->syncProject(
            userId: $message->getUserId(),
            projectId: $message->getProjectId(),
            provider: $message->getProvider(),
            isManual: $message->isManual(),
        );
    }
}
