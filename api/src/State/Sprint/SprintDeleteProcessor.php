<?php

namespace App\State\Sprint;

use ApiPlatform\Doctrine\Common\State\RemoveProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Project;
use App\Entity\Sprint;
use App\Service\Mercure\MercureTopicPublisherInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

readonly class SprintDeleteProcessor implements ProcessorInterface
{
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.remove_processor')]
        private RemoveProcessor                $removeProcessor,
        private MercureTopicPublisherInterface $mercurePublisher,
    )
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): void
    {
        if (!$data instanceof Sprint) {
            return;
        }

        $project = $data->getProject();
        $projectId = $project?->getId();
        $sprintId = $data->getId();

        $this->removeProcessor->process($data, $operation, $uriVariables, $context);

        if ($project instanceof Project && $projectId !== null) {
            $this->publishMercureUpdate($project, $projectId, $sprintId);
        }
    }

    private function publishMercureUpdate(Project $project, int $projectId, ?int $sprintId): void
    {
        $json = json_encode(
            ['@id' => "/sprints/$sprintId", 'status' => 'deleted', 'project' => "/projects/$projectId"],
            JSON_THROW_ON_ERROR,
        );

        $this->mercurePublisher->publishToProjectMembers(
            $project,
            sprintf('/projects/%d/sprints', $projectId),
            $json,
        );
    }
}
