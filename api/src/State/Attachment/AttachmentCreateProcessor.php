<?php

declare(strict_types=1);

namespace App\State\Attachment;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Attachment;
use App\Entity\Issue;
use App\Entity\User;
use App\Repository\IssueRepository;
use App\Security\Voter\IssueVoter;
use App\Service\Attachment\AttachmentStorage;
use Doctrine\ORM\EntityManagerInterface;
use Exception;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Throwable;

/**
 * @implements ProcessorInterface<mixed, Attachment>
 */
final readonly class AttachmentCreateProcessor implements ProcessorInterface
{
    /** @var list<string> */
    public const array ALLOWED_MIME_TYPES = [
        // Images (SVG intentionally excluded to prevent stored XSS)
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'image/avif',
        // Documents & plain text
        'application/pdf',
        'text/plain',
        'text/csv',
        'text/markdown',
        'application/json',
        'application/rtf',
        'text/rtf',
        // Office & OpenDocument
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/vnd.oasis.opendocument.text',
        'application/vnd.oasis.opendocument.spreadsheet',
        'application/vnd.oasis.opendocument.presentation',
        // Archives
        'application/zip',
        'application/gzip',
        'application/x-gzip',
        'application/x-tar',
        'application/x-7z-compressed',
    ];

    public function __construct(
        private EntityManagerInterface $entityManager,
        private IssueRepository $issueRepository,
        private AttachmentStorage $attachmentStorage,
        private Security $security,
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
                ? 'attachment_upload_user:' . $user->getId()
                : 'attachment_upload_ip:' . ($request->getClientIp() ?? 'unknown');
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

        $fileSize = $uploadedFile->getSize();
        if ($fileSize === false || $fileSize <= 0) {
            throw new UnprocessableEntityHttpException('Attachment file cannot be empty.');
        }

        if ($fileSize > AttachmentStorage::MAX_FILE_SIZE_BYTES) {
            throw new UnprocessableEntityHttpException('Attachment file exceeds the maximum allowed size of 10 MB.');
        }

        $detectedMimeType = $this->detectMimeType($uploadedFile);
        if ($detectedMimeType === null || !in_array($detectedMimeType, self::ALLOWED_MIME_TYPES, true)) {
            throw new UnprocessableEntityHttpException('Unsupported attachment file type.');
        }

        try {
            $storedPath = $this->attachmentStorage->store($uploadedFile);
        } catch (Exception $e) {
            throw new BadRequestHttpException('Failed to upload file: ' . $e->getMessage());
        }

        $attachment = new Attachment();
        $attachment->setPath($storedPath);
        $attachment->setType($detectedMimeType);
        $attachment->setIssue($issue);

        try {
            $this->entityManager->persist($attachment);
            $this->entityManager->flush();
        } catch (Throwable $e) {
            $this->attachmentStorage->delete($attachment);
            throw $e;
        }

        return $attachment;
    }

    private function detectMimeType(UploadedFile $uploadedFile): ?string
    {
        try {
            $mimeType = $uploadedFile->getMimeType();
        } catch (Throwable) {
            return null;
        }

        if (!is_string($mimeType) || trim($mimeType) === '') {
            return null;
        }

        return strtolower(trim($mimeType));
    }
}
