<?php

declare(strict_types=1);

namespace App\Tests\MessageHandler;

use App\Entity\Attachment;
use App\Entity\Issue;
use App\Entity\Project;
use App\Message\ScanAttachmentMessage;
use App\MessageHandler\ScanAttachmentHandler;
use App\Repository\AttachmentRepository;
use App\Service\Attachment\AttachmentScannerException;
use App\Service\Attachment\AttachmentScannerInterface;
use App\Service\Attachment\AttachmentScanResult;
use App\Service\Attachment\AttachmentScanStatus;
use App\Service\Attachment\AttachmentStorage;
use App\Service\Mercure\MercureTopicPublisherInterface;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Symfony\Component\Serializer\SerializerInterface;

final class ScanAttachmentHandlerTest extends TestCase
{
    private string $tempProjectDir;

    protected function setUp(): void
    {
        $this->tempProjectDir = sys_get_temp_dir().'/projectcollab-scan-handler-'.uniqid('', true);
        mkdir($this->tempProjectDir.'/var/storage/attachments', 0o750, true);
    }

    protected function tearDown(): void
    {
        $this->removeDirectory($this->tempProjectDir);
    }

    public function testMarksAttachmentCleanAndPublishesMercureUpdate(): void
    {
        $storedPath = 'clean-uuid-1';
        $absolutePath = $this->tempProjectDir.'/var/storage/attachments/'.$storedPath;
        file_put_contents($absolutePath, 'safe file contents');

        $project = $this->createProjectWithId(11);
        $issue = new Issue()->setProject($project);
        $attachment = new Attachment()
            ->setPath($storedPath)
            ->setOriginalName('README.md')
            ->setType('text/markdown')
            ->setPendingScan(true)
            ->setIssue($issue);

        $repository = $this->createStub(AttachmentRepository::class);
        $repository->method('find')->willReturnMap([[42, $attachment]]);

        $scanner = $this->createMock(AttachmentScannerInterface::class);
        $scanner->expects(self::once())
            ->method('scanFile')
            ->with($absolutePath)
            ->willReturn(new AttachmentScanResult(AttachmentScanStatus::Clean));

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::never())->method('remove');
        $em->expects(self::once())->method('flush');

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{"id":1}');

        $mercure = $this->createMock(MercureTopicPublisherInterface::class);
        $mercure->expects(self::once())
            ->method('publishToProjectMembers')
            ->with($project, '/projects/11/issues', '{"id":1}');

        $handler = new ScanAttachmentHandler(
            $em,
            $repository,
            new AttachmentStorage($this->tempProjectDir),
            $scanner,
            $mercure,
            $serializer,
            $this->createStub(LoggerInterface::class),
        );

        $handler(new ScanAttachmentMessage(42));

        self::assertFalse($attachment->isPendingScan());
        self::assertFileExists($absolutePath);
    }

    public function testDeletesInfectedAttachmentFromDatabaseAndDiskAndPublishesMercureUpdate(): void
    {
        $storedPath = 'infected-uuid-1';
        $absolutePath = $this->tempProjectDir.'/var/storage/attachments/'.$storedPath;
        file_put_contents($absolutePath, 'EICAR test payload');

        $project = $this->createProjectWithId(11);
        $issue = new Issue()->setProject($project);
        $attachment = new Attachment()
            ->setPath($storedPath)
            ->setOriginalName('virus.exe')
            ->setType('application/octet-stream')
            ->setPendingScan(true)
            ->setIssue($issue);

        $repository = $this->createStub(AttachmentRepository::class);
        $repository->method('find')->willReturnMap([[99, $attachment]]);

        $scanner = $this->createMock(AttachmentScannerInterface::class);
        $scanner->expects(self::once())
            ->method('scanFile')
            ->with($absolutePath)
            ->willReturn(new AttachmentScanResult(AttachmentScanStatus::Infected, 'Win.Test.EICAR_HDB-1'));

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('remove')->with($attachment);
        $em->expects(self::once())->method('flush');

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{"id":1}');

        $mercure = $this->createMock(MercureTopicPublisherInterface::class);
        $mercure->expects(self::once())
            ->method('publishToProjectMembers')
            ->with($project, '/projects/11/issues', '{"id":1}');

        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::once())->method('warning');

        $handler = new ScanAttachmentHandler(
            $em,
            $repository,
            new AttachmentStorage($this->tempProjectDir),
            $scanner,
            $mercure,
            $serializer,
            $logger,
        );

        $handler(new ScanAttachmentMessage(99));

        self::assertFileDoesNotExist($absolutePath);
    }

    public function testRethrowsScannerExceptionAndKeepsPendingScanTrueForRetry(): void
    {
        $storedPath = 'retry-uuid-1';
        $absolutePath = $this->tempProjectDir.'/var/storage/attachments/'.$storedPath;
        file_put_contents($absolutePath, 'safe bytes');

        $attachment = new Attachment()
            ->setPath($storedPath)
            ->setOriginalName('notes.log')
            ->setType('text/plain')
            ->setPendingScan(true)
            ->setIssue(new Issue());

        $repository = $this->createStub(AttachmentRepository::class);
        $repository->method('find')->willReturnMap([[7, $attachment]]);

        $scanner = $this->createStub(AttachmentScannerInterface::class);
        $scanner->method('scanFile')->willThrowException(new AttachmentScannerException('ClamAV unavailable'));

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::never())->method('flush');
        $em->expects(self::never())->method('remove');

        $handler = new ScanAttachmentHandler(
            $em,
            $repository,
            new AttachmentStorage($this->tempProjectDir),
            $scanner,
            $this->createStub(MercureTopicPublisherInterface::class),
            $this->createStub(SerializerInterface::class),
            $this->createStub(LoggerInterface::class),
        );

        try {
            $handler(new ScanAttachmentMessage(7));
            self::fail('Expected AttachmentScannerException to be rethrown.');
        } catch (AttachmentScannerException $e) {
            self::assertSame('ClamAV unavailable', $e->getMessage());
        }

        self::assertTrue($attachment->isPendingScan());
        self::assertFileExists($absolutePath);
    }

    public function testSkipsWhenAttachmentIsMissingOrAlreadyScanned(): void
    {
        $alreadyScanned = new Attachment()
            ->setPath('done-uuid')
            ->setOriginalName('done.pdf')
            ->setType('application/pdf')
            ->setPendingScan(false)
            ->setIssue(new Issue());

        $repository = $this->createStub(AttachmentRepository::class);
        $repository->method('find')->willReturnMap([
            [1, null],
            [2, $alreadyScanned],
        ]);

        $scanner = $this->createMock(AttachmentScannerInterface::class);
        $scanner->expects(self::never())->method('scanFile');

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::never())->method('flush');

        $handler = new ScanAttachmentHandler(
            $em,
            $repository,
            new AttachmentStorage($this->tempProjectDir),
            $scanner,
            $this->createStub(MercureTopicPublisherInterface::class),
            $this->createStub(SerializerInterface::class),
            $this->createStub(LoggerInterface::class),
        );

        $handler(new ScanAttachmentMessage(1));
        $handler(new ScanAttachmentMessage(2));
    }

    public function testRemovesOrphanedRecordWhenStoredFileIsMissingOnDisk(): void
    {
        $project = $this->createProjectWithId(11);
        $issue = new Issue()->setProject($project);
        $attachment = new Attachment()
            ->setPath('nonexistent-uuid')
            ->setOriginalName('ghost.ai')
            ->setType('application/octet-stream')
            ->setPendingScan(true)
            ->setIssue($issue);

        $repository = $this->createStub(AttachmentRepository::class);
        $repository->method('find')->willReturnMap([[55, $attachment]]);

        $scanner = $this->createMock(AttachmentScannerInterface::class);
        $scanner->expects(self::never())->method('scanFile');

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('remove')->with($attachment);
        $em->expects(self::once())->method('flush');

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{"id":1}');

        $mercure = $this->createMock(MercureTopicPublisherInterface::class);
        $mercure->expects(self::once())->method('publishToProjectMembers');

        $handler = new ScanAttachmentHandler(
            $em,
            $repository,
            new AttachmentStorage($this->tempProjectDir),
            $scanner,
            $mercure,
            $serializer,
            $this->createStub(LoggerInterface::class),
        );

        $handler(new ScanAttachmentMessage(55));
    }

    private function createProjectWithId(int $id): Project
    {
        $project = new Project();
        $reflection = new \ReflectionProperty(Project::class, 'id');
        $reflection->setValue($project, $id);

        return $project;
    }

    private function removeDirectory(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }

        foreach (scandir($dir) ?: [] as $item) {
            if ($item === '.' || $item === '..') {
                continue;
            }
            $path = $dir.'/'.$item;
            if (is_dir($path)) {
                $this->removeDirectory($path);
            } else {
                unlink($path);
            }
        }

        rmdir($dir);
    }
}
