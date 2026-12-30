<?php

declare(strict_types=1);

namespace App\Tests\State\Attachment;

use ApiPlatform\Metadata\Post;
use App\Entity\Attachment;
use App\Entity\Issue;
use App\Message\ScanAttachmentMessage;
use App\Repository\AttachmentRepository;
use App\Repository\IssueRepository;
use App\Security\Voter\IssueVoter;
use App\Service\Attachment\AttachmentFilenameResolver;
use App\Service\Attachment\AttachmentStorage;
use App\State\Attachment\AttachmentCreateProcessor;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Messenger\Envelope;
use Symfony\Component\Messenger\MessageBusInterface;
use Symfony\Component\RateLimiter\LimiterInterface;
use Symfony\Component\RateLimiter\RateLimit;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

final class AttachmentCreateProcessorTest extends TestCase
{
    private string $tempProjectDir;

    protected function setUp(): void
    {
        $this->tempProjectDir = sys_get_temp_dir().'/projectcollab-attachment-create-'.uniqid('', true);
        mkdir($this->tempProjectDir, 0o750, true);
    }

    protected function tearDown(): void
    {
        $this->removeDirectory($this->tempProjectDir);
    }

    public function testThrowsBadRequestWhenRequestContextIsMissing(): void
    {
        $processor = $this->createProcessor();

        $this->expectException(BadRequestHttpException::class);
        $this->expectExceptionMessage('Request context is missing.');
        $processor->process(null, new Post(), [], []);
    }

    public function testThrowsBadRequestWhenFileIsMissing(): void
    {
        $processor = $this->createProcessor();

        $request = new Request([], ['issue' => '/core-api/issues/10']);

        $this->expectException(BadRequestHttpException::class);
        $this->expectExceptionMessage('"file" is required');
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    public function testThrowsBadRequestWhenIssueIsMissing(): void
    {
        $processor = $this->createProcessor();

        $uploadedFile = $this->createUploadedFile('spec.txt', 'hello');
        $request = new Request([], [], [], [], ['file' => $uploadedFile]);

        $this->expectException(BadRequestHttpException::class);
        $this->expectExceptionMessage('"issue" is required');
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    public function testDeniesUploadWithoutIssueEditPermission(): void
    {
        $issue = new Issue();
        $issueRepository = $this->createIssueRepositoryReturning(10, $issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::EDIT, $issue)
            ->willReturn(false);

        $processor = $this->createProcessor(issueRepository: $issueRepository, security: $security);

        $uploadedFile = $this->createUploadedFile('spec.txt', 'hello');
        $request = new Request([], ['issue' => '/core-api/issues/10'], [], [], ['file' => $uploadedFile]);

        $this->expectException(AccessDeniedException::class);
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    public function testRejectsUploadForArchivedIssue(): void
    {
        $issue = new Issue()->setIsArchived(true);
        $issueRepository = $this->createIssueRepositoryReturning(10, $issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $processor = $this->createProcessor(issueRepository: $issueRepository, security: $security);

        $uploadedFile = $this->createUploadedFile('spec.txt', 'hello');
        $request = new Request([], ['issue' => '/core-api/issues/10'], [], [], ['file' => $uploadedFile]);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Archived issues cannot be modified.');
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    public function testRejectsEmptyFile(): void
    {
        $issue = new Issue();
        $issueRepository = $this->createIssueRepositoryReturning(10, $issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $processor = $this->createProcessor(issueRepository: $issueRepository, security: $security);

        $uploadedFile = $this->createUploadedFile('empty.txt', '');
        $request = new Request([], ['issue' => '/core-api/issues/10'], [], [], ['file' => $uploadedFile]);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Attachment file cannot be empty.');
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    public function testRejectsFileExceedingTwentyMegabytes(): void
    {
        $issue = new Issue();
        $issueRepository = $this->createIssueRepositoryReturning(10, $issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $processor = $this->createProcessor(issueRepository: $issueRepository, security: $security);

        $uploadedFile = $this->createStub(UploadedFile::class);
        $uploadedFile->method('isValid')->willReturn(true);
        $uploadedFile->method('getSize')->willReturn(AttachmentStorage::MAX_FILE_SIZE_BYTES + 1);

        $request = new Request([], ['issue' => '/core-api/issues/10'], [], [], ['file' => $uploadedFile]);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('20 MB');
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    public function testRejectsPhpIniSizeUploadErrorWithTwentyMegabyteMessage(): void
    {
        $issue = new Issue();
        $issueRepository = $this->createIssueRepositoryReturning(10, $issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $processor = $this->createProcessor(issueRepository: $issueRepository, security: $security);

        $uploadedFile = $this->createStub(UploadedFile::class);
        $uploadedFile->method('isValid')->willReturn(false);
        $uploadedFile->method('getError')->willReturn(\UPLOAD_ERR_INI_SIZE);

        $request = new Request([], ['issue' => '/core-api/issues/10'], [], [], ['file' => $uploadedFile]);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('20 MB');
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    public function testPreservesOriginalNameSetsPendingScanDispatchesScanMessageAndStoresOpaqueFile(): void
    {
        $issue = new Issue();
        $issueRepository = $this->createIssueRepositoryReturning(42, $issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::EDIT, $issue)
            ->willReturn(true);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())
            ->method('persist')
            ->with(self::callback(static function (mixed $entity): bool {
                if (!$entity instanceof Attachment) {
                    return false;
                }
                $reflection = new \ReflectionProperty(Attachment::class, 'id');
                $reflection->setValue($entity, 77);

                return true;
            }));
        $em->expects(self::once())->method('flush');

        $messageBus = $this->createMock(MessageBusInterface::class);
        $messageBus->expects(self::once())
            ->method('dispatch')
            ->with(self::callback(static fn (object $msg): bool => $msg instanceof ScanAttachmentMessage && $msg->getAttachmentId() === 77))
            ->willReturnCallback(static fn (object $msg): Envelope => new Envelope($msg));

        $processor = $this->createProcessor(
            entityManager: $em,
            issueRepository: $issueRepository,
            security: $security,
            messageBus: $messageBus,
        );

        $uploadedFile = $this->createUploadedFile('Design Notes.md', "# Spec\n\nConfidential details");
        $request = new Request([], ['issue' => '/core-api/issues/42'], [], [], ['file' => $uploadedFile]);

        $attachment = $processor->process(null, new Post(), [], ['request' => $request]);

        self::assertInstanceOf(Attachment::class, $attachment);
        self::assertSame($issue, $attachment->getIssue());
        self::assertSame('Design Notes.md', $attachment->getOriginalName());
        self::assertTrue($attachment->isPendingScan());
        self::assertNotNull($attachment->getPath());
        self::assertStringNotContainsString('/media/', $attachment->getPath());
        self::assertStringNotContainsString('.txt', $attachment->getPath());
        self::assertFileExists($this->tempProjectDir.'/var/storage/attachments/'.$attachment->getPath());
        self::assertDirectoryDoesNotExist($this->tempProjectDir.'/public/media');
    }

    public function testAppendsCounterWhenDuplicateFilenameExistsOnIssue(): void
    {
        $issue = new Issue();
        $issueRepository = $this->createIssueRepositoryReturning(42, $issue);

        $attachmentRepository = $this->createStub(AttachmentRepository::class);
        $attachmentRepository->method('findOriginalNamesByIssue')->willReturn(['test.png', 'test (2).png']);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $processor = $this->createProcessor(
            issueRepository: $issueRepository,
            attachmentRepository: $attachmentRepository,
            security: $security,
        );

        $uploadedFile = $this->createUploadedFile('test.png', 'png-like-bytes');
        $request = new Request([], ['issue' => '/core-api/issues/42'], [], [], ['file' => $uploadedFile]);

        $attachment = $processor->process(null, new Post(), [], ['request' => $request]);

        self::assertSame('test (3).png', $attachment->getOriginalName());
        self::assertTrue($attachment->isPendingScan());
    }

    public function testAcceptsAllFileTypesAndPreservesOriginalExtensions(): void
    {
        $issue = new Issue();
        $issueRepository = $this->createIssueRepositoryReturning(42, $issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $processor = $this->createProcessor(issueRepository: $issueRepository, security: $security);

        $samples = [
            ['README.md', "# Markdown heading\nPlain text content"],
            ['server.log', "[2026-12-30] INFO Started\n"],
            ['build.dockerbuild', gzencode('tar-like-payload') ?: 'gz-bytes'],
            ['artwork.ai', "%PDF-1.5\n%Illustrator payload\n"],
            ['page.html', '<!DOCTYPE html><html><body><p>Hello</p></body></html>'],
            ['vector.svg', '<svg xmlns="http://www.w3.org/2000/svg"><circle r="10"/></svg>'],
            ['raw.bin', "\x00\x01\x02\x03\xFF\xFE"],
            ['Makefile', "all:\n\techo hi\n"],
        ];

        foreach ($samples as [$filename, $content]) {
            $uploadedFile = $this->createUploadedFile($filename, $content, 'application/octet-stream');
            $request = new Request([], ['issue' => '/core-api/issues/42'], [], [], ['file' => $uploadedFile]);

            $attachment = $processor->process(null, new Post(), [], ['request' => $request]);

            self::assertSame($filename, $attachment->getOriginalName(), sprintf('Original name mismatch for %s', $filename));
            self::assertTrue($attachment->isPendingScan());
            self::assertNotEmpty($attachment->getType());
        }
    }

    public function testDeletesStoredFileWhenPersistenceFails(): void
    {
        $issue = new Issue();
        $issueRepository = $this->createIssueRepositoryReturning(42, $issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('persist')->with(self::isInstanceOf(Attachment::class));
        $em->expects(self::once())->method('flush')->willThrowException(new \RuntimeException('Database error'));

        $processor = $this->createProcessor(entityManager: $em, issueRepository: $issueRepository, security: $security);

        $uploadedFile = $this->createUploadedFile('design notes.txt', 'confidential spec');
        $request = new Request([], ['issue' => '/core-api/issues/42'], [], [], ['file' => $uploadedFile]);

        try {
            $processor->process(null, new Post(), [], ['request' => $request]);
            self::fail('Expected RuntimeException to be rethrown.');
        } catch (\RuntimeException $e) {
            self::assertSame('Database error', $e->getMessage());
        }

        $storageDir = $this->tempProjectDir.'/var/storage/attachments';
        $files = is_dir($storageDir) ? array_diff(scandir($storageDir) ?: [], ['.', '..']) : [];
        self::assertSame([], $files);
    }

    public function testEnforcesUploadRateLimit(): void
    {
        $rateLimit = new RateLimit(0, new \DateTimeImmutable('+60 seconds'), false, 30);
        $limiter = $this->createStub(LimiterInterface::class);
        $limiter->method('consume')->willReturn($rateLimit);

        $factory = $this->createStub(RateLimiterFactoryInterface::class);
        $factory->method('create')->willReturn($limiter);

        $processor = $this->createProcessor(limiter: $factory);

        $uploadedFile = $this->createUploadedFile('spec.txt', 'hello');
        $request = new Request([], ['issue' => '/core-api/issues/42'], [], [], ['file' => $uploadedFile]);

        $this->expectException(TooManyRequestsHttpException::class);
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    private function createProcessor(
        ?EntityManagerInterface $entityManager = null,
        ?IssueRepository $issueRepository = null,
        ?AttachmentRepository $attachmentRepository = null,
        ?Security $security = null,
        ?MessageBusInterface $messageBus = null,
        ?RateLimiterFactoryInterface $limiter = null,
    ): AttachmentCreateProcessor {
        if ($attachmentRepository === null) {
            $attachmentRepository = $this->createStub(AttachmentRepository::class);
            $attachmentRepository->method('findOriginalNamesByIssue')->willReturn([]);
        }

        if ($messageBus === null) {
            $messageBus = $this->createStub(MessageBusInterface::class);
            $messageBus->method('dispatch')->willReturnCallback(static fn (object $msg): Envelope => new Envelope($msg));
        }

        return new AttachmentCreateProcessor(
            $entityManager ?? $this->createStub(EntityManagerInterface::class),
            $issueRepository ?? $this->createStub(IssueRepository::class),
            $attachmentRepository,
            new AttachmentStorage($this->tempProjectDir),
            new AttachmentFilenameResolver(),
            $security ?? $this->createStub(Security::class),
            $messageBus,
            null,
            null,
            null,
            $limiter,
        );
    }

    private function createIssueRepositoryReturning(int $id, ?Issue $issue): IssueRepository
    {
        $repo = $this->createStub(IssueRepository::class);
        $repo->method('find')->willReturnMap([[$id, $issue]]);

        return $repo;
    }

    private function createUploadedFile(string $originalName, string $content, string $clientMime = 'text/plain'): UploadedFile
    {
        $tmpPath = $this->tempProjectDir.'/'.uniqid('upload-', true).'.tmp';
        file_put_contents($tmpPath, $content);

        return new UploadedFile($tmpPath, $originalName, $clientMime, null, true);
    }

    private function removeDirectory(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }

        $items = scandir($dir);
        if ($items === false) {
            return;
        }

        foreach ($items as $item) {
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
