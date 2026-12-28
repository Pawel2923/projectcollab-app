<?php

namespace App\State\Issue;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Issue;
use App\Entity\IssueTag;
use App\Entity\Tag;
use App\Exception\IncorrectProcessorDataException;
use App\Security\Voter\IssueVoter;
use App\Service\Issue\IssueIntegrityValidator;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\SoftDelete\IssueSoftDeleteService;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

readonly class IssueUpdateProcessor implements ProcessorInterface
{
    public function __construct(
        #[Autowire(service: PersistProcessor::class)]
        private ProcessorInterface             $processor,
        private EntityManagerInterface         $entityManager,
        private LoggerInterface                $logger,
        private IssueSoftDeleteService         $issueSoftDeleteService,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface            $serializer,
        private Security                       $security,
        private IssueIntegrityValidator        $issueIntegrityValidator,
    )
    {
    }

    /**
     * @param Issue|object $data
     * @param Operation $operation
     * @param array $uriVariables
     * @param array $context
     * @return object
     * @throws ExceptionInterface
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): object
    {
        if (!$data instanceof Issue) {
            $this->logger->error('IssueProcessor: data is not instance of Issue', [
                'data_instanceof' => $data,
            ]);
            throw new IncorrectProcessorDataException();
        }

        $originalData = $this->entityManager->getUnitOfWork()->getOriginalEntityData($data);
        $wasArchived = (bool)($originalData['isArchived'] ?? false);
        $isNowArchived = $data->isArchived();

        if ($wasArchived && $isNowArchived) {
            throw new UnprocessableEntityHttpException('Archived issues cannot be modified.');
        }

        if ($wasArchived !== $isNowArchived && !$this->security->isGranted(IssueVoter::DELETE, $data)) {
            throw new AccessDeniedException('You do not have permission to archive or restore issues.');
        }

        $this->issueIntegrityValidator->validate($data);

        $data->setUpdatedAt(UtcDateTime::now());
        $this->updateTags($data, $context);

        if (!$wasArchived && $isNowArchived) {
            $this->issueSoftDeleteService->softDelete($data);
        }

        $result = $this->processor->process($data, $operation, $uriVariables, $context);

        if ($result instanceof Issue) {
            $this->publishMercureUpdate($result);
        }

        return $result;
    }

    private function updateTags(Issue $data, array $context = []): void
    {
        $request = $context['request'] ?? null;
        $tags = null;

        if ($request?->getContent()) {
            $requestData = json_decode($request->getContent(), true);
            $tags = $requestData['tags'] ?? null;
        }

        if (!is_array($tags)) {
            return;
        }

        $this->logger->info('[IssueUpdateProcessor] Tags: processing issue tags', [
            'tags' => $tags,
        ]);

        foreach ($data->getIssueTags()->toArray() as $issueTag) {
            $data->removeIssueTag($issueTag);
        }

        $issueProjectId = $data->getProject()?->getId();
        $seenTagIds = [];
        foreach ($tags as $tagIri) {
            if (!is_string($tagIri)) {
                continue;
            }

            $tagId = basename($tagIri);
            if ($tagId === '' || !ctype_digit($tagId) || isset($seenTagIds[$tagId])) {
                continue;
            }

            $tag = $this->entityManager->getRepository(Tag::class)->find((int) $tagId);
            if (!$tag instanceof Tag || $tag->isArchived()) {
                $this->logger->error('[IssueUpdateProcessor] Tag not found or archived', [
                    'tagId' => $tagId,
                ]);
                continue;
            }

            if ($issueProjectId === null || $tag->getProject()?->getId() !== $issueProjectId) {
                throw new UnprocessableEntityHttpException('Tag must belong to the same project as the issue.');
            }

            $seenTagIds[$tagId] = true;
            $issueTag = new IssueTag();
            $issueTag->setTag($tag);
            $data->addIssueTag($issueTag);
        }
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMercureUpdate(Issue $issue): void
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
