<?php

namespace App\State\Sprint;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Doctrine\Common\State\RemoveProcessor;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Issue;
use App\Entity\IssueSprint;
use App\Entity\Sprint;
use App\Exception\IncorrectProcessorDataException;
use App\Service\Mercure\MercureTopicPublisherInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

readonly class IssueSprintProcessor implements ProcessorInterface
{
    public function __construct(
        private PersistProcessor               $persistProcessor,
        private RemoveProcessor                $removeProcessor,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface            $serializer,
        private LoggerInterface                $logger,
        private Security                       $security
    )
    {
    }

    /** @param IssueSprint|object $data
     * @throws ExceptionInterface
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): mixed
    {
        if (!$data instanceof IssueSprint) {
            $this->logger->error('IssueSprintProcessor: data is not instance of IssueSprint', [
                'data_instanceof' => $data,
            ]);
            throw new IncorrectProcessorDataException();
        }

        $sprint = $data->getSprint();
        if (!$sprint instanceof Sprint || !$this->security->isGranted('SPRINT_EDIT', $sprint)) {
            throw new AccessDeniedHttpException('You do not have permission to manage issues in this sprint.');
        }

        $issue = $data->getIssue();
        if (!$issue instanceof Issue) {
            throw new UnprocessableEntityHttpException('Issue is required for sprint assignment.');
        }

        $sprintProjectId = $sprint->getProject()?->getId();
        $issueProjectId = $issue->getProject()?->getId();
        if ($sprintProjectId === null || $issueProjectId === null || $sprintProjectId !== $issueProjectId) {
            throw new UnprocessableEntityHttpException('Issue must belong to the same project as the sprint.');
        }

        if (!$this->security->isGranted('ISSUE_EDIT', $issue)) {
            throw new AccessDeniedHttpException('You do not have permission to edit this issue.');
        }

        if ($operation instanceof Delete) {
            $this->removeProcessor->process($data, $operation, $uriVariables, $context);
            $this->publishMercureUpdateForIssue($issue);

            return null;
        }

        $result = $this->persistProcessor->process($data, $operation, $uriVariables, $context);
        $this->publishMercureUpdateForIssue($issue);

        return $result;
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMercureUpdateForIssue(Issue $issue): void
    {
        $project = $issue->getProject();
        $projectId = $project?->getId();
        if ($project === null || $projectId === null) {
            return;
        }

        $json = $this->serializer->serialize($issue, 'jsonld', ['groups' => ['issue:read']]);

        $this->mercurePublisher->publishToProjectMembers(
            $project,
            sprintf('/projects/%d/issues', $projectId),
            $json,
        );
    }
}
