<?php

namespace App\State\ProjectMember;

use ApiPlatform\Doctrine\Common\State\RemoveProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\User;
use App\Service\Mercure\MercureTopicPublisherInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

readonly class ProjectMemberDeleteProcessor implements ProcessorInterface
{
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.remove_processor')]
        private RemoveProcessor                $removeProcessor,
        private Security                       $security,
        private MercureTopicPublisherInterface $mercurePublisher,
    )
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): void
    {
        if (!$data instanceof ProjectMember) {
            return;
        }

        $currentUser = $this->security->getUser();
        if (!$currentUser instanceof User) {
            throw new AccessDeniedHttpException('User not authenticated');
        }

        if ($data->getMember()?->getId() === $currentUser->getId()) {
            throw new AccessDeniedHttpException('You cannot remove yourself from the project');
        }

        if ($data->getRole()?->getValue() === 'CREATOR') {
            throw new AccessDeniedHttpException('You cannot remove the project creator');
        }

        $project = $data->getProject();
        $projectId = $project?->getId();
        $organizationId = $project?->getOrganization()?->getId();
        $memberId = $data->getId();
        $removedUserId = $data->getMember()?->getId();

        $this->removeProcessor->process($data, $operation, $uriVariables, $context);

        if ($project instanceof Project && $projectId !== null) {
            $this->publishMercureUpdate($project, $projectId, $organizationId, $memberId, $removedUserId);
        }
    }

    private function publishMercureUpdate(
        Project $project,
        int $projectId,
        ?int $organizationId,
        ?int $memberId,
        ?int $removedUserId,
    ): void {
        $json = json_encode(['@id' => "/project_members/$memberId", 'status' => 'deleted'], JSON_THROW_ON_ERROR);

        $this->mercurePublisher->publishToProjectMembers(
            $project,
            sprintf('/projects/%d/members', $projectId),
            $json,
        );

        if ($removedUserId !== null && $organizationId !== null) {
            $removedPayload = json_encode(['@id' => "/core-api/projects/$projectId", 'status' => 'removed'], JSON_THROW_ON_ERROR);
            $this->mercurePublisher->publishToUsers(
                [$removedUserId],
                sprintf('/organizations/%d/projects', $organizationId),
                $removedPayload,
            );
        }
    }
}
