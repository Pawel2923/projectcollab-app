<?php

declare(strict_types=1);

namespace App\MessageHandler;

use App\Entity\Attachment;
use App\Entity\Issue;
use App\Message\ScanAttachmentMessage;
use App\Repository\AttachmentRepository;
use App\Service\Attachment\AttachmentScannerException;
use App\Service\Attachment\AttachmentScannerInterface;
use App\Service\Attachment\AttachmentScanStatus;
use App\Service\Attachment\AttachmentStorage;
use App\Service\Mercure\MercureTopicPublisherInterface;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;
use Symfony\Component\Serializer\SerializerInterface;

#[AsMessageHandler]
final readonly class ScanAttachmentHandler
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private AttachmentRepository $attachmentRepository,
        private AttachmentStorage $attachmentStorage,
        private AttachmentScannerInterface $scanner,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface $serializer,
        private LoggerInterface $logger,
    ) {
    }

    public function __invoke(ScanAttachmentMessage $message): void
    {
        $attachment = $this->attachmentRepository->find($message->getAttachmentId());
        if (!$attachment instanceof Attachment) {
            return;
        }

        if (!$attachment->isPendingScan()) {
            return;
        }

        $issue = $attachment->getIssue();
        $absolutePath = $this->attachmentStorage->resolveAbsolutePath($attachment);
        if ($absolutePath === null) {
            $this->logger->warning('Attachment file missing on disk during malware scan; removing orphaned record.', [
                'attachmentId' => $attachment->getId(),
                'issueId' => $issue?->getId(),
                'originalName' => $attachment->getOriginalName(),
            ]);

            $this->entityManager->remove($attachment);
            $this->entityManager->flush();
            $this->publishMercureUpdate($issue);

            return;
        }

        try {
            $result = $this->scanner->scanFile($absolutePath);
        } catch (AttachmentScannerException $e) {
            $this->logger->error('ClamAV attachment scan failed; message will be retried.', [
                'attachmentId' => $attachment->getId(),
                'issueId' => $issue?->getId(),
                'originalName' => $attachment->getOriginalName(),
                'error' => $e->getMessage(),
            ]);

            throw $e;
        }

        if ($result->status === AttachmentScanStatus::Clean) {
            $attachment->setPendingScan(false);
            $this->entityManager->flush();
            $this->publishMercureUpdate($issue);

            return;
        }

        $this->logger->warning('Malware detected in issue attachment; deleting file and record.', [
            'attachmentId' => $attachment->getId(),
            'issueId' => $issue?->getId(),
            'originalName' => $attachment->getOriginalName(),
            'signature' => $result->signature,
        ]);

        $this->entityManager->remove($attachment);
        $this->entityManager->flush();
        $this->attachmentStorage->delete($attachment);
        $this->publishMercureUpdate($issue);
    }

    private function publishMercureUpdate(?Issue $issue): void
    {
        if (!$issue instanceof Issue) {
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
            $this->logger->warning('Failed to publish Mercure update after attachment scan.', [
                'issueId' => $issue->getId(),
                'exception' => $e::class,
                'message' => $e->getMessage(),
            ]);
        }
    }
}
