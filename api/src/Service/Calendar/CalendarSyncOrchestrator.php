<?php

namespace App\Service\Calendar;

use App\Entity\Issue;
use App\Entity\IssueCalendarEvent;
use App\Entity\Project;
use App\Entity\ProjectCalendarSync;
use App\Entity\User;
use App\Entity\UserOAuth;
use App\Enum\CalendarSyncScopeEnum;
use App\Enum\CalendarSyncStatusEnum;
use App\Exception\CalendarReauthRequiredException;
use App\Exception\CalendarTransientException;
use App\Repository\IssueCalendarEventRepository;
use App\Repository\IssueRepository;
use App\Repository\ProjectCalendarSyncRepository;
use App\Repository\ProjectRepository;
use App\Repository\UserOAuthRepository;
use App\Repository\UserRepository;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use InvalidArgumentException;
use Psr\Log\LoggerInterface;
use Symfony\Component\Lock\LockFactory;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;
use Throwable;

class CalendarSyncOrchestrator
{
    public const array SUPPORTED_PROVIDERS = [
        GoogleCalendarService::PROVIDER_KEY,
        MicrosoftCalendarService::PROVIDER_KEY,
    ];

    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly UserRepository $userRepository,
        private readonly ProjectRepository $projectRepository,
        private readonly IssueRepository $issueRepository,
        private readonly UserOAuthRepository $userOAuthRepository,
        private readonly ProjectCalendarSyncRepository $projectCalendarSyncRepository,
        private readonly IssueCalendarEventRepository $issueCalendarEventRepository,
        private readonly CalendarAccessChecker $accessChecker,
        private readonly CalendarIssueEligibilityService $eligibilityService,
        private readonly CalendarTokenManager $tokenManager,
        private readonly GoogleCalendarService $googleCalendarService,
        private readonly MicrosoftCalendarService $microsoftCalendarService,
        private readonly LockFactory $lockFactory,
        private readonly HubInterface $hub,
        private readonly LoggerInterface $logger,
    ) {
    }

    /**
     * Full project reconciliation for one (user, project, provider).
     */
    public function syncProject(int $userId, int $projectId, string $provider, bool $isManual = false): void
    {
        $client = $this->resolveProviderClient($provider);
        $lock = $this->lockFactory->createLock(sprintf('calendar_sync:%d:%s', $userId, $provider), 60.0);
        $lock->acquire(true);

        try {
            $user = $this->userRepository->find($userId);
            $project = $this->projectRepository->find($projectId);
            if (!$user instanceof User || !$project instanceof Project) {
                return;
            }

            $userOAuth = $this->userOAuthRepository->findOneBy(['user' => $user, 'provider' => $provider]);
            if (!$userOAuth instanceof UserOAuth) {
                return;
            }

            if (!$this->accessChecker->canUserViewProject($user, $project)) {
                $this->cleanupProjectUnlocked($user, $project, $userOAuth, $client);

                return;
            }

            $syncConfig = $this->projectCalendarSyncRepository->findOneForUserProjectProvider($user, $project, $provider);
            if (!$syncConfig instanceof ProjectCalendarSync) {
                $syncConfig = (new ProjectCalendarSync())
                    ->setUser($user)
                    ->setProject($project)
                    ->setUserOAuth($userOAuth)
                    ->setProvider($provider);
                $this->entityManager->persist($syncConfig);
            }

            $scope = $syncConfig->getScope();
            $issues = $this->issueRepository->findBy(['project' => $project]);
            $existingEvents = $this->issueCalendarEventRepository->findByUserOAuthAndProject($userOAuth, $project);

            $existingByIssueId = [];
            foreach ($existingEvents as $event) {
                $issueId = $event->getIssue()?->getId();
                if ($issueId !== null) {
                    $existingByIssueId[$issueId] = $event;
                }
            }

            $operationsToUpsert = [];
            $eventsToDelete = [];
            $eligibleIssueIds = [];

            foreach ($issues as $issue) {
                $issueId = $issue->getId();
                if ($issueId === null) {
                    continue;
                }

                $existingEvent = $existingByIssueId[$issueId] ?? null;

                if (!$this->eligibilityService->isIssueEligibleForScope($issue, $user, $scope)) {
                    if ($existingEvent instanceof IssueCalendarEvent) {
                        $eventsToDelete[] = $existingEvent;
                    }
                    continue;
                }

                $payload = $this->eligibilityService->buildPayload($issue, $user, $provider);
                if ($payload === null) {
                    if ($existingEvent instanceof IssueCalendarEvent) {
                        $eventsToDelete[] = $existingEvent;
                    }
                    continue;
                }

                $eligibleIssueIds[$issueId] = true;

                if (
                    !$isManual
                    && $existingEvent instanceof IssueCalendarEvent
                    && $existingEvent->getPayloadHash() === $payload->payloadHash
                ) {
                    continue;
                }

                $operationsToUpsert[] = new CalendarSyncOperation(
                    issue: $issue,
                    payload: $payload,
                    existingEvent: $existingEvent,
                );
            }

            try {
                $accessToken = $this->tokenManager->getValidAccessToken($userOAuth);

                if ($eventsToDelete !== []) {
                    $deletedIds = $client->deleteEvents($userOAuth, $accessToken, $eventsToDelete);
                    $this->removeDeletedCalendarEvents($eventsToDelete, $deletedIds);
                }

                $batchResult = $client->upsertEvents(
                    $userOAuth,
                    $accessToken,
                    $operationsToUpsert,
                    recreateMissing: $isManual,
                );

                $this->persistUpsertResults($userOAuth, $provider, $operationsToUpsert, $batchResult);
                // Flush event inserts/removals before counting synced rows in DB.
                $this->entityManager->flush();

                $now = UtcDateTime::now();
                $syncedCount = $this->issueCalendarEventRepository->countByUserOAuthAndProject($userOAuth, $project);

                if ($batchResult->hasTransientFailures) {
                    $syncConfig
                        ->setSyncStatus(CalendarSyncStatusEnum::ERROR)
                        ->setLastErrorCode('provider_temporarily_unavailable')
                        ->setLastSyncedCount($syncedCount);
                    $this->entityManager->flush();
                    $this->publishMercureUpdate($user, $projectId, $provider);

                    throw new CalendarTransientException($provider, 'Some calendar events failed with transient provider errors.');
                }

                $syncConfig
                    ->setSyncStatus($batchResult->failedIssueIds === [] ? CalendarSyncStatusEnum::SYNCED : CalendarSyncStatusEnum::ERROR)
                    ->setLastErrorCode($batchResult->failedIssueIds === [] ? null : 'partial_sync_failure')
                    ->setLastSyncedAt($now)
                    ->setLastSyncedCount($syncedCount);
                $userOAuth->setLastSyncedAt($now);

                $this->entityManager->flush();
                $this->publishMercureUpdate($user, $projectId, $provider);
            } catch (CalendarReauthRequiredException $exception) {
                $this->handleReauthRequired($userOAuth, $syncConfig, $user, $projectId, $provider);
            } catch (CalendarTransientException $exception) {
                $syncConfig
                    ->setSyncStatus(CalendarSyncStatusEnum::ERROR)
                    ->setLastErrorCode('provider_temporarily_unavailable');
                $this->entityManager->flush();
                $this->publishMercureUpdate($user, $projectId, $provider);

                throw $exception;
            }
        } finally {
            $lock->release();
        }
    }

    /**
     * Reconciles a single issue across all subscribed users and existing event holders.
     */
    public function reconcileIssue(int $issueId, int $projectId): void
    {
        $project = $this->projectRepository->find($projectId);
        $issue = $this->issueRepository->find($issueId);
        if (!$project instanceof Project) {
            return;
        }

        // Collect unique (userId, provider) pairs from active auto-sync configs AND existing IssueCalendarEvent rows.
        $targets = [];

        foreach ($this->projectCalendarSyncRepository->findActiveAutoSyncForProject($project) as $syncConfig) {
            $userId = $syncConfig->getUser()?->getId();
            if ($userId !== null) {
                $key = $userId . ':' . $syncConfig->getProvider();
                $targets[$key] = ['userId' => $userId, 'provider' => $syncConfig->getProvider()];
            }
        }

        if ($issue instanceof Issue) {
            foreach ($this->issueCalendarEventRepository->findByIssue($issue) as $existingEvent) {
                $userId = $existingEvent->getUserOAuth()?->getUser()?->getId();
                $provider = (string) $existingEvent->getProvider();
                if ($userId !== null && in_array($provider, self::SUPPORTED_PROVIDERS, true)) {
                    $key = $userId . ':' . $provider;
                    $targets[$key] = ['userId' => $userId, 'provider' => $provider];
                }
            }
        }

        foreach ($targets as $target) {
            $this->reconcileSingleIssueForUser(
                $target['userId'],
                $projectId,
                $issueId,
                $target['provider'],
            );
        }
    }

    /**
     * Syncs an explicit list of already-authorized issues for the legacy POST /calendar/sync endpoint.
     *
     * @param list<Issue> $issues
     */
    public function syncAuthorizedIssues(User $user, array $issues, string $provider): void
    {
        $client = $this->resolveProviderClient($provider);
        $userId = $user->getId();
        if ($userId === null || $issues === []) {
            return;
        }

        $lock = $this->lockFactory->createLock(sprintf('calendar_sync:%d:%s', $userId, $provider), 60.0);
        $lock->acquire(true);

        try {
            $userOAuth = $this->userOAuthRepository->findOneBy(['user' => $user, 'provider' => $provider]);
            if (!$userOAuth instanceof UserOAuth) {
                throw new CalendarReauthRequiredException($provider, 'Calendar provider is not connected.');
            }

            $existingByIssueId = $this->issueCalendarEventRepository->findByUserOAuthAndIssues($userOAuth, $issues);
            $operations = [];

            foreach ($issues as $issue) {
                if (!$this->accessChecker->canUserViewIssue($user, $issue)) {
                    continue;
                }
                if (!$this->eligibilityService->isIssueEligibleForScope($issue, $user, CalendarSyncScopeEnum::ALL_ISSUES)) {
                    continue;
                }

                $payload = $this->eligibilityService->buildPayload($issue, $user, $provider);
                if ($payload === null) {
                    continue;
                }

                $operations[] = new CalendarSyncOperation(
                    issue: $issue,
                    payload: $payload,
                    existingEvent: $existingByIssueId[$issue->getId()] ?? null,
                );
            }

            if ($operations === []) {
                return;
            }

            $accessToken = $this->tokenManager->getValidAccessToken($userOAuth);
            $batchResult = $client->upsertEvents($userOAuth, $accessToken, $operations, recreateMissing: true);
            $this->persistUpsertResults($userOAuth, $provider, $operations, $batchResult);

            $userOAuth->setLastSyncedAt(UtcDateTime::now());
            $this->entityManager->flush();
            $this->publishMercureUpdate($user, null, $provider);
        } finally {
            $lock->release();
        }
    }

    /**
     * Cleans up all synced remote events and project sync configs for a user on a project
     * (e.g. when member is removed/blocked or project is archived).
     */
    public function cleanupProject(int $userId, int $projectId, ?string $provider = null): void
    {
        $providers = $provider !== null ? [$provider] : self::SUPPORTED_PROVIDERS;

        foreach ($providers as $targetProvider) {
            if (!in_array($targetProvider, self::SUPPORTED_PROVIDERS, true)) {
                continue;
            }

            $client = $this->resolveProviderClient($targetProvider);
            $lock = $this->lockFactory->createLock(sprintf('calendar_sync:%d:%s', $userId, $targetProvider), 60.0);
            $lock->acquire(true);

            try {
                $user = $this->userRepository->find($userId);
                $project = $this->projectRepository->find($projectId);
                if (!$user instanceof User || !$project instanceof Project) {
                    continue;
                }

                $userOAuth = $this->userOAuthRepository->findOneBy(['user' => $user, 'provider' => $targetProvider]);
                if (!$userOAuth instanceof UserOAuth) {
                    continue;
                }

                $this->cleanupProjectUnlocked($user, $project, $userOAuth, $client);
            } finally {
                $lock->release();
            }
        }
    }

    /**
     * Best-effort deletes all remote calendar events belonging to a UserOAuth before disconnect.
     */
    public function removeAllRemoteEventsForConnection(UserOAuth $userOAuth): void
    {
        $provider = (string) $userOAuth->getProvider();
        if (!in_array($provider, self::SUPPORTED_PROVIDERS, true)) {
            return;
        }

        $events = $userOAuth->getCalendarEvents()->toArray();
        if ($events === []) {
            return;
        }

        try {
            $client = $this->resolveProviderClient($provider);
            $accessToken = $this->tokenManager->getValidAccessToken($userOAuth);
            $client->deleteEvents($userOAuth, $accessToken, $events);
        } catch (Throwable $exception) {
            $this->logger->warning('CalendarSyncOrchestrator: Best-effort remote cleanup on disconnect failed', [
                'userOAuthId' => $userOAuth->getId(),
                'provider' => $provider,
                'error' => $exception->getMessage(),
            ]);
        }
    }

    private function reconcileSingleIssueForUser(int $userId, int $projectId, int $issueId, string $provider): void
    {
        $client = $this->resolveProviderClient($provider);
        $lock = $this->lockFactory->createLock(sprintf('calendar_sync:%d:%s', $userId, $provider), 60.0);
        $lock->acquire(true);

        try {
            $user = $this->userRepository->find($userId);
            $project = $this->projectRepository->find($projectId);
            if (!$user instanceof User || !$project instanceof Project) {
                return;
            }

            $userOAuth = $this->userOAuthRepository->findOneBy(['user' => $user, 'provider' => $provider]);
            if (!$userOAuth instanceof UserOAuth || $userOAuth->needsReauth()) {
                return;
            }

            if (!$this->accessChecker->canUserViewProject($user, $project)) {
                $this->cleanupProjectUnlocked($user, $project, $userOAuth, $client);

                return;
            }

            $syncConfig = $this->projectCalendarSyncRepository->findOneForUserProjectProvider($user, $project, $provider);
            $issue = $this->issueRepository->find($issueId);
            $existingEvent = $issue instanceof Issue
                ? $this->issueCalendarEventRepository->findOneBy(['issue' => $issue, 'userOAuth' => $userOAuth])
                : null;

            $isAutoEnabled = $syncConfig instanceof ProjectCalendarSync && $syncConfig->isAutoSyncEnabled();
            $scope = $syncConfig instanceof ProjectCalendarSync
                ? $syncConfig->getScope()
                : CalendarSyncScopeEnum::ALL_ISSUES;

            $shouldExist = $issue instanceof Issue
                && $isAutoEnabled
                && $this->eligibilityService->isIssueEligibleForScope($issue, $user, $scope);

            if (!$shouldExist) {
                if (!$existingEvent instanceof IssueCalendarEvent) {
                    return;
                }

                try {
                    $accessToken = $this->tokenManager->getValidAccessToken($userOAuth);
                    $deletedIds = $client->deleteEvents($userOAuth, $accessToken, [$existingEvent]);
                    $this->removeDeletedCalendarEvents([$existingEvent], $deletedIds);
                    $this->entityManager->flush();

                    if ($syncConfig instanceof ProjectCalendarSync) {
                        $syncConfig->setLastSyncedCount(
                            $this->issueCalendarEventRepository->countByUserOAuthAndProject($userOAuth, $project),
                        );
                    }
                    $this->entityManager->flush();
                    $this->publishMercureUpdate($user, $projectId, $provider);
                } catch (CalendarReauthRequiredException) {
                    $this->handleReauthRequired($userOAuth, $syncConfig, $user, $projectId, $provider);
                }

                return;
            }

            $payload = $this->eligibilityService->buildPayload($issue, $user, $provider);
            if ($payload === null) {
                return;
            }

            if (
                $existingEvent instanceof IssueCalendarEvent
                && $existingEvent->getPayloadHash() === $payload->payloadHash
            ) {
                return;
            }

            $operation = new CalendarSyncOperation(
                issue: $issue,
                payload: $payload,
                existingEvent: $existingEvent,
            );

            try {
                $accessToken = $this->tokenManager->getValidAccessToken($userOAuth);
                $batchResult = $client->upsertEvents($userOAuth, $accessToken, [$operation], recreateMissing: false);
                $this->persistUpsertResults($userOAuth, $provider, [$operation], $batchResult);
                $this->entityManager->flush();

                $now = UtcDateTime::now();
                $userOAuth->setLastSyncedAt($now);
                if ($syncConfig instanceof ProjectCalendarSync) {
                    $syncConfig
                        ->setSyncStatus($batchResult->failedIssueIds === [] ? CalendarSyncStatusEnum::SYNCED : CalendarSyncStatusEnum::ERROR)
                        ->setLastErrorCode($batchResult->failedIssueIds === [] ? null : 'partial_sync_failure')
                        ->setLastSyncedAt($now)
                        ->setLastSyncedCount($this->issueCalendarEventRepository->countByUserOAuthAndProject($userOAuth, $project));
                }

                $this->entityManager->flush();
                $this->publishMercureUpdate($user, $projectId, $provider);

                if ($batchResult->hasTransientFailures) {
                    throw new CalendarTransientException($provider, 'Transient failure while auto-syncing issue.');
                }
            } catch (CalendarReauthRequiredException) {
                $this->handleReauthRequired($userOAuth, $syncConfig, $user, $projectId, $provider);
            }
        } finally {
            $lock->release();
        }
    }

    private function cleanupProjectUnlocked(
        User $user,
        Project $project,
        UserOAuth $userOAuth,
        CalendarProviderClientInterface $client,
    ): void {
        $existingEvents = $this->issueCalendarEventRepository->findByUserOAuthAndProject($userOAuth, $project);
        if ($existingEvents !== []) {
            try {
                $accessToken = $this->tokenManager->getValidAccessToken($userOAuth);
                $client->deleteEvents($userOAuth, $accessToken, $existingEvents);
            } catch (Throwable $exception) {
                $this->logger->warning('CalendarSyncOrchestrator: Remote cleanup failed during access revocation', [
                    'userId' => $user->getId(),
                    'projectId' => $project->getId(),
                    'provider' => $client->getProviderKey(),
                    'error' => $exception->getMessage(),
                ]);
            }

            foreach ($existingEvents as $event) {
                $this->entityManager->remove($event);
            }
        }

        $syncConfig = $this->projectCalendarSyncRepository->findOneForUserProjectProvider(
            $user,
            $project,
            $client->getProviderKey(),
        );
        if ($syncConfig instanceof ProjectCalendarSync) {
            $this->entityManager->remove($syncConfig);
        }

        $this->entityManager->flush();
        $this->publishMercureUpdate($user, $project->getId(), $client->getProviderKey());
    }

    /**
     * @param list<CalendarSyncOperation> $operations
     */
    private function persistUpsertResults(
        UserOAuth $userOAuth,
        string $provider,
        array $operations,
        CalendarBatchResult $batchResult,
    ): void {
        $operationsByIssueId = [];
        foreach ($operations as $operation) {
            $operationsByIssueId[$operation->payload->issueId] = $operation;
        }

        $now = UtcDateTime::now();

        foreach ($batchResult->succeeded as $success) {
            $operation = $operationsByIssueId[$success->issueId] ?? null;
            if ($operation === null) {
                continue;
            }

            $entity = $operation->existingEvent;
            if (!$entity instanceof IssueCalendarEvent) {
                $entity = (new IssueCalendarEvent())
                    ->setIssue($operation->issue)
                    ->setUserOAuth($userOAuth)
                    ->setProvider($provider);
                $this->entityManager->persist($entity);
            }

            $entity
                ->setExternalEventId($success->externalEventId)
                ->setExternalHtmlLink($success->externalHtmlLink ?? $entity->getExternalHtmlLink())
                ->setPayloadHash($success->payloadHash)
                ->setExternalTransactionId($success->externalTransactionId)
                ->setLastSyncedAt($now);
        }

        foreach ($batchResult->removedMissingIssueIds as $missingIssueId) {
            $operation = $operationsByIssueId[$missingIssueId] ?? null;
            if ($operation?->existingEvent instanceof IssueCalendarEvent) {
                $this->entityManager->remove($operation->existingEvent);
            }
        }
    }

    /**
     * @param list<IssueCalendarEvent> $events
     * @param list<int> $deletedIds
     */
    private function removeDeletedCalendarEvents(array $events, array $deletedIds): void
    {
        $deletedLookup = array_flip($deletedIds);
        foreach ($events as $event) {
            $id = $event->getId();
            if ($id !== null && isset($deletedLookup[$id])) {
                $this->entityManager->remove($event);
            }
        }
    }

    private function handleReauthRequired(
        UserOAuth $userOAuth,
        ?ProjectCalendarSync $syncConfig,
        User $user,
        int $projectId,
        string $provider,
    ): void {
        $userOAuth->setNeedsReauth(true)->setLastError('reauth_required');
        if ($syncConfig instanceof ProjectCalendarSync) {
            $syncConfig
                ->setSyncStatus(CalendarSyncStatusEnum::REAUTH_REQUIRED)
                ->setLastErrorCode('reauth_required');
        }
        $this->entityManager->flush();
        $this->publishMercureUpdate($user, $projectId, $provider);
    }

    private function resolveProviderClient(string $provider): CalendarProviderClientInterface
    {
        return match ($provider) {
            GoogleCalendarService::PROVIDER_KEY => $this->googleCalendarService,
            MicrosoftCalendarService::PROVIDER_KEY => $this->microsoftCalendarService,
            default => throw new InvalidArgumentException(sprintf('Unsupported calendar provider "%s".', $provider)),
        };
    }

    private function publishMercureUpdate(User $user, ?int $projectId, string $provider): void
    {
        if ($user->getId() === null) {
            return;
        }

        try {
            $this->hub->publish(new Update(
                "/users/{$user->getId()}/calendar-sync",
                json_encode([
                    'status' => 'updated',
                    'projectId' => $projectId,
                    'provider' => $provider,
                ], JSON_THROW_ON_ERROR),
                true,
            ));

            $this->hub->publish(new Update(
                "/users/{$user->getId()}/oauth",
                json_encode(['status' => 'updated', 'provider' => $provider], JSON_THROW_ON_ERROR),
                true,
            ));
        } catch (Throwable $exception) {
            $this->logger->warning('CalendarSyncOrchestrator: Failed publishing Mercure update', [
                'userId' => $user->getId(),
                'error' => $exception->getMessage(),
            ]);
        }
    }
}
