<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Attachment;
use App\Entity\Issue;
use App\Security\Voter\IssueVoter;
use App\Service\Attachment\AttachmentStorage;
use Doctrine\ORM\EntityManagerInterface;
use Exception;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

#[AsController]
class CreateAttachmentController extends AbstractController
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly AttachmentStorage $attachmentStorage,
        private readonly Security $security,
    ) {
    }

    public function __invoke(Request $request): Attachment
    {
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

        $issue = $this->entityManager->getRepository(Issue::class)->find($issueId);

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

        return $attachment;
    }
}
