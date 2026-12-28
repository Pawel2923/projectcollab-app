<?php

namespace App\State;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Comment;
use App\Exception\IncorrectProcessorDataException;
use App\Security\Voter\CommentVoter;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

readonly class CommentUpdateProcessor implements ProcessorInterface
{
    public function __construct(
        private LoggerInterface                $logger,
        #[Autowire(service: PersistProcessor::class)]
        private ProcessorInterface             $persistProcessor,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface            $serializer,
        private EntityManagerInterface         $entityManager,
        private Security                       $security,
    )
    {
    }

    /** @throws ExceptionInterface
     * @var Comment|object $data
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Comment
    {
        if (!$data instanceof Comment) {
            $this->logger->error('CommentUpdateProcessor: data is not instance of Comment', [
                'data_instanceof' => $data,
            ]);
            throw new IncorrectProcessorDataException();
        }

        if ($data->getIssue()?->isArchived()) {
            throw new UnprocessableEntityHttpException('Cannot modify comments on an archived issue.');
        }

        $originalData = $this->entityManager->getUnitOfWork()->getOriginalEntityData($data);
        $wasArchived = (bool)($originalData['isArchived'] ?? false);
        $isNowArchived = (bool)$data->isArchived();

        if ($wasArchived && $isNowArchived) {
            throw new UnprocessableEntityHttpException('Archived comments cannot be modified.');
        }

        if ($wasArchived !== $isNowArchived && !$this->security->isGranted(CommentVoter::DELETE, $data)) {
            throw new AccessDeniedException('You do not have permission to archive or restore this comment.');
        }

        $data->setUpdatedAt(UtcDateTime::now());

        /** @var Comment $result */
        $result = $this->persistProcessor->process($data, $operation, $uriVariables, $context);

        $this->publishMercureUpdate($result);

        return $result;
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMercureUpdate(Comment $comment): void
    {
        $issue = $comment->getIssue();
        $project = $issue?->getProject();
        $projectId = $project?->getId();
        $issueId = $issue?->getId();
        if ($project === null || $projectId === null || $issueId === null) {
            return;
        }

        $json = $this->serializer->serialize($comment, 'jsonld', ['groups' => ['comment:read']]);

        $this->mercurePublisher->publishToProjectMembers(
            $project,
            sprintf('/projects/%d/issues/%d/comments', $projectId, $issueId),
            $json,
        );
    }
}
