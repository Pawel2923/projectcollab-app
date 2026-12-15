<?php

namespace App\MessageHandler;

use App\Message\SyncCalendarToProvider;
use App\Repository\IssueRepository;
use App\Repository\UserRepository;
use App\Service\Calendar\CalendarSyncOrchestrator;
use Psr\Log\LoggerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;

#[AsMessageHandler]
readonly class SyncCalendarHandler
{
    public function __construct(
        private UserRepository $userRepository,
        private IssueRepository $issueRepository,
        private CalendarSyncOrchestrator $orchestrator,
        private LoggerInterface $logger,
    ) {
    }

    public function __invoke(SyncCalendarToProvider $message): void
    {
        $user = $this->userRepository->find($message->getUserId());
        $issues = $this->issueRepository->findBy(['id' => $message->getIssueIds()]);

        if ($issues === [] || $user === null) {
            $this->logger->warning('SyncCalendarHandler: Skipping sync - user or issues not found', [
                'userId' => $message->getUserId(),
                'issueIds' => $message->getIssueIds(),
            ]);

            return;
        }

        $this->orchestrator->syncAuthorizedIssues($user, $issues, $message->getProvider());
    }
}
