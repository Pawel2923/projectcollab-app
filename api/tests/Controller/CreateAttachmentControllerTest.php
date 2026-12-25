<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\CreateAttachmentController;
use App\Entity\Attachment;
use App\Entity\Issue;
use App\Security\Voter\IssueVoter;
use App\Service\Attachment\AttachmentStorage;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\String\Slugger\AsciiSlugger;

final class CreateAttachmentControllerTest extends TestCase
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

    public function testThrowsBadRequestWhenFileIsMissing(): void
    {
        $controller = new CreateAttachmentController(
            $this->createStub(EntityManagerInterface::class),
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $this->createStub(Security::class),
        );

        $request = new Request([], ['issue' => '/core-api/issues/10']);

        $this->expectException(BadRequestHttpException::class);
        $this->expectExceptionMessage('"file" is required');
        $controller($request);
    }

    public function testThrowsBadRequestWhenIssueIsMissing(): void
    {
        $controller = new CreateAttachmentController(
            $this->createStub(EntityManagerInterface::class),
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $this->createStub(Security::class),
        );

        $uploadedFile = $this->createUploadedFile('spec.txt', 'hello');
        $request = new Request([], [], [], [], ['file' => $uploadedFile]);

        $this->expectException(BadRequestHttpException::class);
        $this->expectExceptionMessage('"issue" is required');
        $controller($request);
    }

    public function testDeniesUploadWithoutIssueEditPermission(): void
    {
        $issue = new Issue();
        $em = $this->createEntityManagerReturningIssue(10, $issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::EDIT, $issue)
            ->willReturn(false);

        $controller = new CreateAttachmentController(
            $em,
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $security,
        );

        $uploadedFile = $this->createUploadedFile('spec.txt', 'hello');
        $request = new Request([], ['issue' => '/core-api/issues/10'], [], [], ['file' => $uploadedFile]);

        $this->expectException(AccessDeniedException::class);
        $controller($request);
    }

    public function testRejectsUploadForArchivedIssue(): void
    {
        $issue = (new Issue())->setIsArchived(true);
        $em = $this->createEntityManagerReturningIssue(10, $issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $controller = new CreateAttachmentController(
            $em,
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $security,
        );

        $uploadedFile = $this->createUploadedFile('spec.txt', 'hello');
        $request = new Request([], ['issue' => '/core-api/issues/10'], [], [], ['file' => $uploadedFile]);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Archived issues cannot be modified.');
        $controller($request);
    }

    public function testRejectsFileExceedingTenMegabytes(): void
    {
        $issue = new Issue();
        $em = $this->createEntityManagerReturningIssue(10, $issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $controller = new CreateAttachmentController(
            $em,
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $security,
        );

        $uploadedFile = $this->createStub(UploadedFile::class);
        $uploadedFile->method('getSize')->willReturn(AttachmentStorage::MAX_FILE_SIZE_BYTES + 1);

        $request = new Request([], ['issue' => '/core-api/issues/10'], [], [], ['file' => $uploadedFile]);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('10 MB');
        $controller($request);
    }

    public function testStoresFilePrivatelyAndReturnsAttachment(): void
    {
        $issue = new Issue();
        $em = $this->createEntityManagerReturningIssue(42, $issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::EDIT, $issue)
            ->willReturn(true);

        $storage = new AttachmentStorage($this->tempProjectDir, new AsciiSlugger());
        $controller = new CreateAttachmentController($em, $storage, $security);

        $uploadedFile = $this->createUploadedFile('design notes.txt', 'confidential spec');
        $request = new Request([], ['issue' => '/core-api/issues/42'], [], [], ['file' => $uploadedFile]);

        $attachment = $controller($request);

        self::assertInstanceOf(Attachment::class, $attachment);
        self::assertSame($issue, $attachment->getIssue());
        self::assertNotNull($attachment->getPath());
        self::assertStringNotContainsString('/media/', $attachment->getPath());
        self::assertFileExists($this->tempProjectDir . '/var/storage/attachments/' . $attachment->getPath());
        self::assertDirectoryDoesNotExist($this->tempProjectDir . '/public/media');
    }

    private function createEntityManagerReturningIssue(int $id, ?Issue $issue): EntityManagerInterface
    {
        $repo = $this->createStub(EntityRepository::class);
        $repo->method('find')->willReturnMap([[$id, $issue]]);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnMap([[Issue::class, $repo]]);

        return $em;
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
