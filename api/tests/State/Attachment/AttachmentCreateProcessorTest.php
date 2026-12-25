<?php

declare(strict_types=1);

namespace App\Tests\State\Attachment;

use ApiPlatform\Metadata\Post;
use App\Entity\Attachment;
use App\Entity\Issue;
use App\Repository\IssueRepository;
use App\Security\Voter\IssueVoter;
use App\Service\Attachment\AttachmentStorage;
use App\State\Attachment\AttachmentCreateProcessor;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;
use RuntimeException;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\String\Slugger\AsciiSlugger;

final class AttachmentCreateProcessorTest extends TestCase
{
    private string $tempProjectDir;

    protected function setUp(): void
    {
        $this->tempProjectDir = sys_get_temp_dir() . '/projectcollab-attachment-create-' . uniqid('', true);
        mkdir($this->tempProjectDir, 0750, true);
    }

    protected function tearDown(): void
    {
        $this->removeDirectory($this->tempProjectDir);
    }

    public function testThrowsBadRequestWhenRequestContextIsMissing(): void
    {
        $processor = new AttachmentCreateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $this->createStub(IssueRepository::class),
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $this->createStub(Security::class),
        );

        $this->expectException(BadRequestHttpException::class);
        $this->expectExceptionMessage('Request context is missing.');
        $processor->process(null, new Post(), [], []);
    }

    public function testThrowsBadRequestWhenFileIsMissing(): void
    {
        $processor = new AttachmentCreateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $this->createStub(IssueRepository::class),
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $this->createStub(Security::class),
        );

        $request = new Request([], ['issue' => '/core-api/issues/10']);

        $this->expectException(BadRequestHttpException::class);
        $this->expectExceptionMessage('"file" is required');
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    public function testThrowsBadRequestWhenIssueIsMissing(): void
    {
        $processor = new AttachmentCreateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $this->createStub(IssueRepository::class),
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $this->createStub(Security::class),
        );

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

        $processor = new AttachmentCreateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $issueRepository,
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $security,
        );

        $uploadedFile = $this->createUploadedFile('spec.txt', 'hello');
        $request = new Request([], ['issue' => '/core-api/issues/10'], [], [], ['file' => $uploadedFile]);

        $this->expectException(AccessDeniedException::class);
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    public function testRejectsUploadForArchivedIssue(): void
    {
        $issue = (new Issue())->setIsArchived(true);
        $issueRepository = $this->createIssueRepositoryReturning(10, $issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $processor = new AttachmentCreateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $issueRepository,
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $security,
        );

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

        $processor = new AttachmentCreateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $issueRepository,
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $security,
        );

        $uploadedFile = $this->createUploadedFile('empty.txt', '');
        $request = new Request([], ['issue' => '/core-api/issues/10'], [], [], ['file' => $uploadedFile]);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Attachment file cannot be empty.');
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    public function testRejectsFileExceedingTenMegabytes(): void
    {
        $issue = new Issue();
        $issueRepository = $this->createIssueRepositoryReturning(10, $issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $processor = new AttachmentCreateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $issueRepository,
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $security,
        );

        $uploadedFile = $this->createStub(UploadedFile::class);
        $uploadedFile->method('getSize')->willReturn(AttachmentStorage::MAX_FILE_SIZE_BYTES + 1);

        $request = new Request([], ['issue' => '/core-api/issues/10'], [], [], ['file' => $uploadedFile]);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('10 MB');
        $processor->process(null, new Post(), [], ['request' => $request]);
    }

    public function testStoresFilePrivatelyPersistsAndReturnsAttachment(): void
    {
        $issue = new Issue();
        $issueRepository = $this->createIssueRepositoryReturning(42, $issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::EDIT, $issue)
            ->willReturn(true);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('persist')->with(self::isInstanceOf(Attachment::class));
        $em->expects(self::once())->method('flush');

        $storage = new AttachmentStorage($this->tempProjectDir, new AsciiSlugger());
        $processor = new AttachmentCreateProcessor($em, $issueRepository, $storage, $security);

        $uploadedFile = $this->createUploadedFile('design notes.txt', 'confidential spec');
        $request = new Request([], ['issue' => '/core-api/issues/42'], [], [], ['file' => $uploadedFile]);

        $attachment = $processor->process(null, new Post(), [], ['request' => $request]);

        self::assertInstanceOf(Attachment::class, $attachment);
        self::assertSame($issue, $attachment->getIssue());
        self::assertSame('text/plain', $attachment->getType());
        self::assertNotNull($attachment->getPath());
        self::assertStringNotContainsString('/media/', $attachment->getPath());
        self::assertFileExists($this->tempProjectDir . '/var/storage/attachments/' . $attachment->getPath());
        self::assertDirectoryDoesNotExist($this->tempProjectDir . '/public/media');
    }

    public function testDeletesStoredFileWhenPersistenceFails(): void
    {
        $issue = new Issue();
        $issueRepository = $this->createIssueRepositoryReturning(42, $issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('persist')->with(self::isInstanceOf(Attachment::class));
        $em->expects(self::once())->method('flush')->willThrowException(new RuntimeException('Database error'));

        $storage = new AttachmentStorage($this->tempProjectDir, new AsciiSlugger());
        $processor = new AttachmentCreateProcessor($em, $issueRepository, $storage, $security);

        $uploadedFile = $this->createUploadedFile('design notes.txt', 'confidential spec');
        $request = new Request([], ['issue' => '/core-api/issues/42'], [], [], ['file' => $uploadedFile]);

        try {
            $processor->process(null, new Post(), [], ['request' => $request]);
            self::fail('Expected RuntimeException to be rethrown.');
        } catch (RuntimeException $e) {
            self::assertSame('Database error', $e->getMessage());
        }

        $storageDir = $this->tempProjectDir . '/var/storage/attachments';
        $files = is_dir($storageDir) ? array_diff(scandir($storageDir) ?: [], ['.', '..']) : [];
        self::assertSame([], $files);
    }

    private function createIssueRepositoryReturning(int $id, ?Issue $issue): IssueRepository
    {
        $repo = $this->createStub(IssueRepository::class);
        $repo->method('find')->willReturnMap([[$id, $issue]]);

        return $repo;
    }

    private function createUploadedFile(string $originalName, string $content): UploadedFile
    {
        $tmpPath = $this->tempProjectDir . '/' . uniqid('upload-', true) . '.tmp';
        file_put_contents($tmpPath, $content);

        return new UploadedFile($tmpPath, $originalName, 'text/plain', null, true);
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
            $path = $dir . '/' . $item;
            if (is_dir($path)) {
                $this->removeDirectory($path);
            } else {
                unlink($path);
            }
        }

        rmdir($dir);
    }
}
