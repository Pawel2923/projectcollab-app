<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\DownloadAttachmentController;
use App\Entity\Attachment;
use App\Entity\Issue;
use App\Security\Voter\IssueVoter;
use App\Service\Attachment\AttachmentFilenameResolver;
use App\Service\Attachment\AttachmentStorage;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

final class DownloadAttachmentControllerTest extends TestCase
{
    private string $tempProjectDir;

    protected function setUp(): void
    {
        $this->tempProjectDir = sys_get_temp_dir().'/projectcollab-attachment-download-'.uniqid('', true);
        mkdir($this->tempProjectDir.'/var/storage/attachments', 0o750, true);
    }

    protected function tearDown(): void
    {
        $this->removeDirectory($this->tempProjectDir);
    }

    public function testThrowsNotFoundWhenAttachmentDoesNotExist(): void
    {
        $controller = new DownloadAttachmentController(
            $this->createEntityManagerReturningAttachment(99, null),
            new AttachmentStorage($this->tempProjectDir),
            new AttachmentFilenameResolver(),
            $this->createStub(Security::class),
        );

        $this->expectException(NotFoundHttpException::class);
        $controller(99);
    }

    public function testDeniesDownloadWithoutIssueViewPermission(): void
    {
        $issue = new Issue();
        $attachment = new Attachment()
            ->setPath('uuid-1')
            ->setOriginalName('secret-report.pdf')
            ->setType('application/pdf')
            ->setPendingScan(false)
            ->setIssue($issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::VIEW, $issue)
            ->willReturn(false);

        $controller = new DownloadAttachmentController(
            $this->createEntityManagerReturningAttachment(5, $attachment),
            new AttachmentStorage($this->tempProjectDir),
            new AttachmentFilenameResolver(),
            $security,
        );

        $this->expectException(AccessDeniedException::class);
        $controller(5);
    }

    public function testReturnsNotFoundForArchivedIssueWhenNotAdmin(): void
    {
        $issue = new Issue()->setIsArchived(true);
        $attachment = new Attachment()
            ->setPath('uuid-2')
            ->setOriginalName('secret-report.pdf')
            ->setType('application/pdf')
            ->setPendingScan(false)
            ->setIssue($issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with('ROLE_ADMIN')
            ->willReturn(false);

        $controller = new DownloadAttachmentController(
            $this->createEntityManagerReturningAttachment(5, $attachment),
            new AttachmentStorage($this->tempProjectDir),
            new AttachmentFilenameResolver(),
            $security,
        );

        $this->expectException(NotFoundHttpException::class);
        $controller(5);
    }

    public function testBlocksDownloadWithConflictWhileAttachmentIsPendingScan(): void
    {
        $storedPath = 'uuid-pending';
        file_put_contents($this->tempProjectDir.'/var/storage/attachments/'.$storedPath, 'unscanned bytes');

        $issue = new Issue();
        $attachment = new Attachment()
            ->setPath($storedPath)
            ->setOriginalName('image.dockerbuild')
            ->setType('application/gzip')
            ->setPendingScan(true)
            ->setIssue($issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::VIEW, $issue)
            ->willReturn(true);

        $controller = new DownloadAttachmentController(
            $this->createEntityManagerReturningAttachment(8, $attachment),
            new AttachmentStorage($this->tempProjectDir),
            new AttachmentFilenameResolver(),
            $security,
        );

        $this->expectException(ConflictHttpException::class);
        $this->expectExceptionMessage('pending malware scan');
        $controller(8);
    }

    public function testReturnsBinaryFileResponseWithOriginalFilenameAndSecurityHeaders(): void
    {
        $storedPath = 'c4f9b90e-65a1-4fd7-89a3-876543210000';
        file_put_contents($this->tempProjectDir.'/var/storage/attachments/'.$storedPath, 'private content');

        $issue = new Issue();
        $attachment = new Attachment()
            ->setPath($storedPath)
            ->setOriginalName('załącznik (2).dockerbuild')
            ->setType('application/gzip')
            ->setPendingScan(false)
            ->setIssue($issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::VIEW, $issue)
            ->willReturn(true);

        $controller = new DownloadAttachmentController(
            $this->createEntityManagerReturningAttachment(7, $attachment),
            new AttachmentStorage($this->tempProjectDir),
            new AttachmentFilenameResolver(),
            $security,
        );

        $response = $controller(7);

        self::assertSame(200, $response->getStatusCode());
        self::assertSame('application/octet-stream', $response->headers->get('Content-Type'));
        self::assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
        self::assertSame('sandbox', $response->headers->get('Content-Security-Policy'));
        self::assertStringContainsString('attachment', (string) $response->headers->get('Content-Disposition'));
        self::assertStringContainsString('.dockerbuild', (string) $response->headers->get('Content-Disposition'));
        self::assertStringNotContainsString($storedPath, (string) $response->headers->get('Content-Disposition'));
        self::assertStringContainsString('private', (string) $response->headers->get('Cache-Control'));
        self::assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
    }

    private function createEntityManagerReturningAttachment(int $id, ?Attachment $attachment): EntityManagerInterface
    {
        $repo = $this->createStub(EntityRepository::class);
        $repo->method('find')->willReturnMap([[$id, $attachment]]);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnMap([[Attachment::class, $repo]]);

        return $em;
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
