<?php

namespace App\State\Project;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Project;
use App\Exception\IncorrectProcessorDataException;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\SoftDelete\ProjectSoftDeleteService;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

readonly class ProjectUpdateProcessor implements ProcessorInterface
{
    public function __construct(
        private PersistProcessor               $processor,
        private ProjectSoftDeleteService       $softDeleteService,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface            $serializer
    )
    {
    }

    /**
     * @throws ExceptionInterface
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Project
    {
        if (!$data instanceof Project) {
            throw new IncorrectProcessorDataException('ProjectUpdateProcessor can only process Project objects.');
        }

        if ($data->isArchived()) {
            $this->softDeleteService->softDelete($data);
        }

        /** @var Project $result */
        $result = $this->processor->process($data, $operation, $uriVariables, $context);

        $this->publishMercureUpdate($result);

        return $result;
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMercureUpdate(Project $project): void
    {
        $organizationId = $project->getOrganization()?->getId();
        $projectId = $project->getId();
        $json = $this->serializer->serialize($project, 'jsonld', ['groups' => ['project:read']]);

        if ($organizationId !== null) {
            $this->mercurePublisher->publishToProjectMembers(
                $project,
                sprintf('/organizations/%d/projects', $organizationId),
                $json,
            );
        }

        if ($projectId !== null) {
            $this->mercurePublisher->publishToProjectMembers(
                $project,
                sprintf('/projects/%d', $projectId),
                $json,
            );
        }
    }
}
