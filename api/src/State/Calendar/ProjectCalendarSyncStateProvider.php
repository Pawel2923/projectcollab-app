<?php

namespace App\State\Calendar;

use ApiPlatform\Metadata\Exception\AccessDeniedException;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\DTO\Calendar\ProjectCalendarSyncStateDto;
use App\Entity\Project;
use App\Entity\User;
use App\Repository\ProjectCalendarSyncRepository;
use App\Repository\ProjectRepository;
use App\Repository\UserOAuthRepository;
use App\Security\Voter\ProjectVoter;
use App\Service\Calendar\CalendarSyncOrchestrator;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final readonly class ProjectCalendarSyncStateProvider implements ProviderInterface
{
    public function __construct(
        private Security $security,
        private ProjectRepository $projectRepository,
        private UserOAuthRepository $userOAuthRepository,
        private ProjectCalendarSyncRepository $projectCalendarSyncRepository,
        private CalendarProviderStatusMapper $statusMapper,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): ProjectCalendarSyncStateDto
    {
        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new AccessDeniedException('Authentication required.');
        }

        $projectId = isset($uriVariables['projectId']) ? (int) $uriVariables['projectId'] : 0;
        $project = $this->projectRepository->find($projectId);
        if (!$project instanceof Project) {
            throw new NotFoundHttpException('Project not found.');
        }

        if (!$this->security->isGranted(ProjectVoter::VIEW, $project)) {
            throw new AccessDeniedException('You do not have access to this project.');
        }

        $oauthByProvider = [];
        foreach ($this->userOAuthRepository->findBy(['user' => $user]) as $userOAuth) {
            $providerKey = (string) $userOAuth->getProvider();
            $oauthByProvider[$providerKey] = $userOAuth;
        }

        $syncByProvider = [];
        foreach ($this->projectCalendarSyncRepository->findForUserAndProject($user, $project) as $syncConfig) {
            $syncByProvider[$syncConfig->getProvider()] = $syncConfig;
        }

        $providers = [];
        foreach (CalendarSyncOrchestrator::SUPPORTED_PROVIDERS as $provider) {
            $providers[] = $this->statusMapper->map(
                provider: $provider,
                project: $project,
                userOAuth: $oauthByProvider[$provider] ?? null,
                syncConfig: $syncByProvider[$provider] ?? null,
            );
        }

        return new ProjectCalendarSyncStateDto(
            projectId: (int) $project->getId(),
            providers: $providers,
        );
    }
}
