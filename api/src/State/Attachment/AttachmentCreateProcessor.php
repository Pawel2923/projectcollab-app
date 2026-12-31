<?php

declare(strict_types=1);

namespace App\State\Attachment;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Attachment;
use App\Entity\Issue;
use App\Entity\User;
use App\Message\ScanAttachmentMessage;
use App\Repository\AttachmentRepository;
use App\Repository\IssueRepository;
use App\Security\Voter\IssueVoter;
use App\Service\Attachment\AttachmentFilenameResolver;
use App\Service\Attachment\AttachmentStorage;
use App\Service\Mercure\MercureTopicPublisherInterface;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\Serializer\SerializerInterface;

/**
 * @implements ProcessorInterface<mixed, Attachment>
 */
final readonly class AttachmentCreateProcessor implements ProcessorInterface
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private IssueRepository $issueRepository,
        private AttachmentRepository $attachmentRepository,
        private AttachmentStorage $attachmentStorage,
        private AttachmentFilenameResolver $filenameResolver,
        private Security $security,
        private MessageBusInterface $messageBus,
        private ?MercureTopicPublisherInterface $mercurePublisher = null,
        private ?SerializerInterface $serializer = null,
        private ?LoggerInterface $logger = null,
        #[Autowire(service: 'limiter.attachment_upload_user')]
        private ?RateLimiterFactoryInterface $attachmentUploadUserLimiter = null,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Attachment
    {
        $request = $context['request'] ?? null;
        if (!$request instanceof Request) {
            throw new BadRequestHttpException('Request context is missing.');
        }

        if ($this->attachmentUploadUserLimiter !== null) {
            $user = $this->security->getUser();
            $key = $user instanceof User && $user->getId() !== null
                ? 'attachment_upload_user:'.$user->getId()
                : 'attachment_upload_ip:'.($request->getClientIp() ?? 'unknown');
            $limit = $this->attachmentUploadUserLimiter->create($key)->consume(1);
            if (!$limit->isAccepted()) {
                $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many attachment uploads. Please wait before trying again.');
            }
        }

        $uploadedFile = $request->files->get('file');
        $issueIri = $request->request->get('issue');

        if (!$uploadedFile instanceof UploadedFile) {
            throw new BadRequestHttpException('"file" is required');
        }

        if (!is_string($issueIri) || trim($issueIri) === '') {
            throw new BadRequestHttpException('"issue" is required');
        }

        $issueId = preg_match('/issues\/(\d+)/', $issueIri, $matches) ? (int) $matches[1] : (int) $issueIri;
        if ($issueId <= 0) {
            throw new BadRequestHttpException('Issue not found');
        }

        $issue = $this->issueRepository->find($issueId);
        if (!$issue instanceof Issue) {
            throw new BadRequestHttpException('Issue not found');
        }

        if (!$this->security->isGranted(IssueVoter::EDIT, $issue)) {
            throw new AccessDeniedException('You do not have permission to attach files to this issue.');
        }

        if ($issue->isArchived()) {
            throw new UnprocessableEntityHttpException('Archived issues cannot be modified.');
        }

        if (!$uploadedFile->isValid()) {
            $errorCode = $uploadedFile->getError();
            if ($errorCode === \UPLOAD_ERR_INI_SIZE || $errorCode === \UPLOAD_ERR_FORM_SIZE) {
                throw new UnprocessableEntityHttpException('Attachment file exceeds the maximum allowed size of 20 MB.');
            }

            throw new BadRequestHttpException('File upload failed.');
        }

        $fileSize = $uploadedFile->getSize();
        if ($fileSize === false || $fileSize <= 0) {
            throw new UnprocessableEntityHttpException('Attachment file cannot be empty.');
        }

        if ($fileSize > AttachmentStorage::MAX_FILE_SIZE_BYTES) {
            throw new UnprocessableEntityHttpException('Attachment file exceeds the maximum allowed size of 20 MB.');
        }

        $detectedMimeType = $this->detectMimeType($uploadedFile);
        $existingNames = $this->attachmentRepository->findOriginalNamesByIssue($issue);
        $resolvedOriginalName = $this->filenameResolver->resolveUniqueName(
            $uploadedFile->getClientOriginalName(),
            $existingNames,
        );

        try {
            $storedPath = $this->attachmentStorage->store($uploadedFile);
        } catch (\Exception $e) {
            throw new BadRequestHttpException('Failed to upload file: '.$e->getMessage());
        }

        $attachment = new Attachment();
        $attachment->setPath($storedPath);
        $attachment->setOriginalName($resolvedOriginalName);
        $attachment->setType($detectedMimeType);
        $attachment->setPendingScan(true);
        $attachment->setIssue($issue);

        try {
            $this->entityManager->persist($attachment);
            $this->entityManager->flush();
        } catch (\Throwable $e) {
            $this->attachmentStorage->delete($attachment);
            throw $e;
        }

        $attachmentId = $attachment->getId();
        if ($attachmentId !== null) {
            $this->messageBus->dispatch(new ScanAttachmentMessage($attachmentId));
        }

        $this->publishMercureUpdate($issue);

        return $attachment;
    }

    private function detectMimeType(UploadedFile $uploadedFile): string
    {
        try {
            $mimeType = $uploadedFile->getMimeType();
            if (is_string($mimeType) && trim($mimeType) !== '') {
                return strtolower(trim($mimeType));
            }
        } catch (\Throwable) {
            // Fall back to client MIME type or application/octet-stream
        }

        $clientMimeType = $uploadedFile->getClientMimeType();
        if (is_string($clientMimeType) && trim($clientMimeType) !== '') {
            return strtolower(trim($clientMimeType));
        }

        return 'application/octet-stream';
    }

    private function publishMercureUpdate(Issue $issue): void
    {
        if ($this->mercurePublisher === null || $this->serializer === null) {
            return;
        }

        $project = $issue->getProject();
        $projectId = $project?->getId();
        if ($project === null || $projectId === null) {
            return;
        }

        try {
            $json = $this->serializer->serialize($issue, 'jsonld', ['groups' => ['issue:read']]);
            $this->mercurePublisher->publishToProjectMembers(
                $project,
                sprintf('/projects/%d/issues', $projectId),
                $json,
            );
        } catch (\Throwable $e) {
            $this->logger?->warning('Failed to publish Mercure update after attachment upload.', [
                'issueId' => $issue->getId(),
                'exception' => $e::class,
                'message' => $e->getMessage(),
            ]);
        }
    }
}
