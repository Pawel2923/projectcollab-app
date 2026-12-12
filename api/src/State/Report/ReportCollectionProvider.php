<?php

declare(strict_types=1);

namespace App\State\Report;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Project;
use App\Repository\ProjectRepository;
use App\Security\Voter\ProjectVoter;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

readonly class ReportCollectionProvider implements ProviderInterface
{
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.collection_provider')]
        private ProviderInterface $collectionProvider,
        private ProjectRepository $projectRepository,
        private Security $security,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): object|array|null
    {
        $projectId = $uriVariables['projectId'] ?? null;
        $project = is_numeric($projectId) ? $this->projectRepository->find((int) $projectId) : null;

        if (!$project instanceof Project) {
            throw new NotFoundHttpException('Project not found.');
        }

        if ($project->isArchived() && !$this->security->isGranted('ROLE_ADMIN')) {
            throw new NotFoundHttpException('Project not found.');
        }

        if (!$this->security->isGranted(ProjectVoter::VIEW, $project)) {
            throw new AccessDeniedException('You do not have permission to view reports for this project.');
        }

        return $this->collectionProvider->provide($operation, $uriVariables, $context);
    }
}
