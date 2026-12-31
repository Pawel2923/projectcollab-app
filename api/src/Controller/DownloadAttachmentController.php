<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Attachment;
use App\Entity\Issue;
use App\Security\Voter\IssueVoter;
use App\Service\Attachment\AttachmentFilenameResolver;
use App\Service\Attachment\AttachmentStorage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

#[AsController]
readonly class DownloadAttachmentController
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private AttachmentStorage $attachmentStorage,
        private AttachmentFilenameResolver $filenameResolver,
        private Security $security,
    ) {
    }

    #[Route(
        path: '/core-api/attachments/{id}/download',
        name: 'api_attachment_download',
        requirements: ['id' => '\d+'],
        methods: ['GET'],
    )]
    public function __invoke(int $id): BinaryFileResponse
    {
        $attachment = $this->entityManager->getRepository(Attachment::class)->find($id);
        if (!$attachment instanceof Attachment) {
            throw new NotFoundHttpException('Attachment not found.');
        }

        $issue = $attachment->getIssue();
        if (!$issue instanceof Issue) {
            throw new NotFoundHttpException('Attachment not found.');
        }

        if ($issue->isArchived() && !$this->security->isGranted('ROLE_ADMIN')) {
            throw new NotFoundHttpException('Attachment not found.');
        }

        if (!$this->security->isGranted(IssueVoter::VIEW, $issue)) {
            throw new AccessDeniedException('You do not have permission to download this attachment.');
        }

        if ($attachment->isPendingScan()) {
            throw new ConflictHttpException('Attachment is pending malware scan and cannot be downloaded yet.');
        }

        $absolutePath = $this->attachmentStorage->resolveAbsolutePath($attachment);
        if ($absolutePath === null) {
            throw new NotFoundHttpException('Attachment file not found.');
        }

        $originalName = $attachment->getOriginalName();
        $downloadFilename = ($originalName !== null && trim($originalName) !== '')
            ? $originalName
            : basename($attachment->getPath() ?? 'attachment');
        $asciiFallback = $this->filenameResolver->buildAsciiFallback($downloadFilename);

        $response = new BinaryFileResponse($absolutePath);
        $response->setContentDisposition(ResponseHeaderBag::DISPOSITION_ATTACHMENT, $downloadFilename, $asciiFallback);
        $response->headers->set('Content-Type', 'application/octet-stream');
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Content-Security-Policy', 'sandbox');
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }
}
