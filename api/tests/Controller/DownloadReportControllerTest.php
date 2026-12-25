<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\DownloadReportController;
use App\Entity\Project;
use App\Entity\Report;
use App\Security\Voter\ProjectVoter;
use App\Service\Report\ReportStorage;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

final class DownloadReportControllerTest extends TestCase
{
    private string $tempProjectDir;

    protected function setUp(): void
    {
        $this->tempProjectDir = sys_get_temp_dir() . '/download-report-test-' . bin2hex(random_bytes(6));
        mkdir($this->tempProjectDir, 0750, true);
    }

    protected function tearDown(): void
    {
        $privateDir = $this->tempProjectDir . '/var/storage/reports';
        if (is_dir($privateDir)) {
            foreach (glob($privateDir . '/*') ?: [] as $file) {
                unlink($file);
            }
            rmdir($privateDir);
            rmdir($this->tempProjectDir . '/var/storage');
            rmdir($this->tempProjectDir . '/var');
        }
        if (is_dir($this->tempProjectDir)) {
            rmdir($this->tempProjectDir);
        }
    }

    public function testThrowsNotFoundWhenReportDoesNotExist(): void
    {
        $repo = $this->createStub(EntityRepository::class);
        $repo->method('find')->willReturnMap([[99, null]]);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnMap([[Report::class, $repo]]);

        $controller = new DownloadReportController(
            $em,
            new ReportStorage($this->tempProjectDir),
            $this->createStub(Security::class),
        );

        $this->expectException(NotFoundHttpException::class);
        $controller(99);
    }

    public function testThrowsAccessDeniedWhenUserCannotViewProject(): void
    {
        $project = new Project();
        $report = (new Report())->setProject($project)->setName('r.pdf')->setFileUrl('r.pdf');

        $repo = $this->createStub(EntityRepository::class);
        $repo->method('find')->willReturnMap([[5, $report]]);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnMap([[Report::class, $repo]]);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(false);

        $controller = new DownloadReportController($em, new ReportStorage($this->tempProjectDir), $security);

        $this->expectException(AccessDeniedException::class);
        $controller(5);
    }

    public function testThrowsNotFoundWhenProjectIsArchivedForNonAdmin(): void
    {
        $project = (new Project())->setIsArchived(true);
        $report = (new Report())->setProject($project)->setName('r.pdf')->setFileUrl('r.pdf');

        $repo = $this->createStub(EntityRepository::class);
        $repo->method('find')->willReturnMap([[5, $report]]);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnMap([[Report::class, $repo]]);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(false);

        $controller = new DownloadReportController($em, new ReportStorage($this->tempProjectDir), $security);

        $this->expectException(NotFoundHttpException::class);
        $controller(5);
    }

    public function testReturnsBinaryFileResponseWhenAuthorized(): void
    {
        $storage = new ReportStorage($this->tempProjectDir);
        $filePath = $storage->prepareFilePath('activity_1_20261212.pdf');
        file_put_contents($filePath, '%PDF-1.4');

        $project = new Project();
        $report = (new Report())
            ->setProject($project)
            ->setName('activity_1_20261212.pdf')
            ->setFileUrl('activity_1_20261212.pdf');

        $repo = $this->createStub(EntityRepository::class);
        $repo->method('find')->willReturnMap([[12, $report]]);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnMap([[Report::class, $repo]]);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturnCallback(
            fn (mixed $attr, mixed $subject = null): bool => $attr === ProjectVoter::VIEW && $subject === $project
        );

        $controller = new DownloadReportController($em, $storage, $security);
        $response = $controller(12);

        self::assertInstanceOf(BinaryFileResponse::class, $response);
        self::assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
        self::assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
        self::assertStringContainsString('attachment', (string) $response->headers->get('Content-Disposition'));
        self::assertStringContainsString('activity_1_20261212.pdf', (string) $response->headers->get('Content-Disposition'));
    }
}
