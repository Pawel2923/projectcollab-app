<?php

declare(strict_types=1);

namespace App\State\Attachment;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Attachment;
use App\Entity\Issue;
use App\Repository\IssueRepository;
use App\Security\Voter\IssueVoter;
use App\Service\Attachment\AttachmentStorage;
use Doctrine\ORM\EntityManagerInterface;
use Exception;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Throwable;

/**
 * @implements ProcessorInterface<mixed, Attachment>
 */
final readonly class AttachmentCreateProcessor implements ProcessorInterface
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private IssueRepository $issueRepository,
        private AttachmentStorage $attachmentStorage,
        private Security $security,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Attachment
    {
        $request = $context['request'] ?? null;
        if (!$request instanceof Request) {
            throw new BadRequestHttpException('Request context is missing.');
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

        try {
            $storedPath = $this->attachmentStorage->store($uploadedFile);
        } catch (Exception $e) {
            throw new BadRequestHttpException('Failed to upload file: ' . $e->getMessage());
        }

        $attachment = new Attachment();
        $attachment->setPath($storedPath);
        $attachment->setType($uploadedFile->getClientMimeType() ?? 'application/octet-stream');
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
}
