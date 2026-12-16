<?php

namespace App\State\Calendar;

use ApiPlatform\Metadata\Exception\AccessDeniedException;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\DTO\Calendar\CalendarProviderSyncStatusDto;
use App\Entity\Project;
use App\Entity\ProjectCalendarSync;
use App\Entity\User;
use App\Entity\UserOAuth;
use App\Enum\CalendarSyncStatusEnum;
use App\Message\SyncProjectCalendarMessage;
use App\Repository\ProjectCalendarSyncRepository;
use App\Repository\ProjectRepository;
use App\Repository\UserOAuthRepository;
use App\Security\Voter\ProjectVoter;
use App\Service\Calendar\CalendarSyncOrchestrator;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\RateLimiter\RateLimiterFactory;

final readonly class TriggerProjectCalendarSyncProcessor implements ProcessorInterface
{
    public function __construct(
        private Security $security,
        private ProjectRepository $projectRepository,
        private UserOAuthRepository $userOAuthRepository,
        private ProjectCalendarSyncRepository $projectCalendarSyncRepository,
        private EntityManagerInterface $entityManager,
        private MessageBusInterface $messageBus,
        private CalendarProviderStatusMapper $statusMapper,
        private HubInterface $hub,
        #[Autowire(service: 'limiter.calendar_manual_sync')]
        private RateLimiterFactory $calendarManualSyncLimiter,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): CalendarProviderSyncStatusDto
    {
        $user = $this->security->getUser();
        if (!$user instanceof User || $user->getId() === null) {
            throw new AccessDeniedException('Authentication required.');
        }

        $projectId = isset($uriVariables['projectId']) ? (int) $uriVariables['projectId'] : 0;
        $provider = (string) ($uriVariables['provider'] ?? '');

        if (!in_array($provider, CalendarSyncOrchestrator::SUPPORTED_PROVIDERS, true)) {
            throw new BadRequestHttpException('Unsupported calendar provider.');
        }

        $project = $this->projectRepository->find($projectId);
        if (!$project instanceof Project) {
            throw new NotFoundHttpException('Project not found.');
        }

        if (!$this->security->isGranted(ProjectVoter::VIEW, $project)) {
            throw new AccessDeniedException('You do not have access to this project.');
        }

        $userOAuth = $this->userOAuthRepository->findOneBy(['user' => $user, 'provider' => $provider]);
        if (!$userOAuth instanceof UserOAuth) {
            throw new ConflictHttpException('Calendar provider is not connected.');
        }

        if ($userOAuth->needsReauth()) {
            throw new ConflictHttpException('Calendar provider requires re-authentication.');
        }

        $limiter = $this->calendarManualSyncLimiter->create(
            sprintf('calendar_sync:%d:%d:%s', $user->getId(), $projectId, $provider),
        );
        $limit = $limiter->consume(1);
        if (!$limit->isAccepted()) {
            $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
            throw new TooManyRequestsHttpException($retryAfter, 'Too many calendar sync requests. Please wait before trying again.');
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

        // Idempotent guard: if already syncing, avoid queuing duplicate manual sync jobs.
        if ($syncConfig->getSyncStatus() !== CalendarSyncStatusEnum::SYNCING) {
            $syncConfig
                ->setSyncStatus(CalendarSyncStatusEnum::SYNCING)
                ->setLastErrorCode(null);
            $this->entityManager->flush();

            $this->messageBus->dispatch(new SyncProjectCalendarMessage(
                userId: $user->getId(),
                projectId: (int) $project->getId(),
                provider: $provider,
                isManual: true,
            ));

            $this->hub->publish(new Update(
                "/users/{$user->getId()}/calendar-sync",
                json_encode([
                    'status' => 'syncing',
                    'projectId' => $project->getId(),
                    'provider' => $provider,
                ], JSON_THROW_ON_ERROR),
                true,
            ));
        }

        return $this->statusMapper->map($provider, $project, $userOAuth, $syncConfig);
    }
}
