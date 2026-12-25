<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\DownloadAttachmentController;
use App\Entity\Attachment;
use App\Entity\Issue;
use App\Security\Voter\IssueVoter;
use App\Service\Attachment\AttachmentStorage;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\String\Slugger\AsciiSlugger;

final class DownloadAttachmentControllerTest extends TestCase
{
    private string $tempProjectDir;

    protected function setUp(): void
    {
        $this->tempProjectDir = sys_get_temp_dir() . '/projectcollab-attachment-download-' . uniqid('', true);
        mkdir($this->tempProjectDir . '/var/storage/attachments', 0750, true);
    }

    protected function tearDown(): void
    {
        $this->removeDirectory($this->tempProjectDir);
    }

    public function testThrowsNotFoundWhenAttachmentDoesNotExist(): void
    {
        $controller = new DownloadAttachmentController(
            $this->createEntityManagerReturningAttachment(99, null),
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $this->createStub(Security::class),
        );

        $this->expectException(NotFoundHttpException::class);
        $controller(99);
    }

    public function testDeniesDownloadWithoutIssueViewPermission(): void
    {
        $issue = new Issue();
        $attachment = (new Attachment())
            ->setPath('secret-report.pdf')
            ->setType('application/pdf')
            ->setIssue($issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::VIEW, $issue)
            ->willReturn(false);

        $controller = new DownloadAttachmentController(
            $this->createEntityManagerReturningAttachment(5, $attachment),
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $security,
        );

        $this->expectException(AccessDeniedException::class);
        $controller(5);
    }

    public function testReturnsNotFoundForArchivedIssueWhenNotAdmin(): void
    {
        $issue = (new Issue())->setIsArchived(true);
        $attachment = (new Attachment())
            ->setPath('secret-report.pdf')
            ->setType('application/pdf')
            ->setIssue($issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with('ROLE_ADMIN')
            ->willReturn(false);

        $controller = new DownloadAttachmentController(
            $this->createEntityManagerReturningAttachment(5, $attachment),
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $security,
        );

        $this->expectException(NotFoundHttpException::class);
        $controller(5);
    }

    public function testReturnsBinaryFileResponseWithSecurityHeadersForAuthorizedUser(): void
    {
        $filename = 'spec-123.txt';
        file_put_contents($this->tempProjectDir . '/var/storage/attachments/' . $filename, 'private content');

        $issue = new Issue();
        $attachment = (new Attachment())
            ->setPath($filename)
            ->setType('text/plain')
            ->setIssue($issue);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::VIEW, $issue)
            ->willReturn(true);

        $controller = new DownloadAttachmentController(
            $this->createEntityManagerReturningAttachment(7, $attachment),
            new AttachmentStorage($this->tempProjectDir, new AsciiSlugger()),
            $security,
        );

        $response = $controller(7);

        self::assertSame(200, $response->getStatusCode());
        self::assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
        self::assertStringContainsString('attachment', (string) $response->headers->get('Content-Disposition'));
        self::assertStringContainsString($filename, (string) $response->headers->get('Content-Disposition'));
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
