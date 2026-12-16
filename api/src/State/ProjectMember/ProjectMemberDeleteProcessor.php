<?php

namespace App\State\ProjectMember;

use ApiPlatform\Doctrine\Common\State\RemoveProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\ProjectMember;
use App\Entity\User;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;

readonly class ProjectMemberDeleteProcessor implements ProcessorInterface
{
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.remove_processor')]
        private RemoveProcessor $removeProcessor,
        private Security        $security,
        private HubInterface    $hub,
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

        $projectId = $data->getProject()?->getId();

        $this->removeProcessor->process($data, $operation, $uriVariables, $context);

        if ($projectId) {
            $this->publishMercureUpdate($projectId, $data);
        }
    }

    private function publishMercureUpdate(int $projectId, ProjectMember $member): void
    {
        $topic = "/project_members?projectId=$projectId";
        $json = json_encode(['@id' => "/project_members/{$member->getId()}", 'status' => 'deleted']);

        $update = new Update(
            $topic,
            $json,
            false
        );

        $this->hub->publish($update);
    }
}
