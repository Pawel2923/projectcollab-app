<?php

declare(strict_types=1);

namespace App\Tests\Service\Report;

use App\Entity\Report;
use App\Service\Report\ReportStorage;
use PHPUnit\Framework\TestCase;

final class ReportStorageTest extends TestCase
{
    private string $tempProjectDir;

    protected function setUp(): void
    {
        $this->tempProjectDir = sys_get_temp_dir() . '/report-storage-test-' . bin2hex(random_bytes(6));
        mkdir($this->tempProjectDir, 0750, true);
    }

    protected function tearDown(): void
    {
        $this->removeDirectory($this->tempProjectDir);
    }

    public function testPrepareFilePathCreatesPrivateDirectoryAndSanitizesBasename(): void
    {
        $storage = new ReportStorage($this->tempProjectDir);

        $path = $storage->prepareFilePath('../../activity_1_20261212.pdf');

        self::assertSame(
            $this->tempProjectDir . '/var/storage/reports/activity_1_20261212.pdf',
            $path
        );
        self::assertDirectoryExists($this->tempProjectDir . '/var/storage/reports');
    }

    public function testResolveAbsolutePathPrefersPrivateStorage(): void
    {
        $storage = new ReportStorage($this->tempProjectDir);
        $privatePath = $storage->prepareFilePath('activity_1.pdf');
        file_put_contents($privatePath, 'pdf-content');

        $report = new Report();
        $report->setName('activity_1.pdf');
        $report->setFileUrl('activity_1.pdf');

        self::assertSame($privatePath, $storage->resolveAbsolutePath($report));
    }

    public function testResolveAbsolutePathFallsBackToLegacyPublicReports(): void
    {
        $legacyDir = $this->tempProjectDir . '/public/reports';
        mkdir($legacyDir, 0750, true);
        $legacyFile = $legacyDir . '/legacy_report.csv';
        file_put_contents($legacyFile, 'csv-content');

        $storage = new ReportStorage($this->tempProjectDir);
        $report = new Report();
        $report->setName('legacy_report.csv');
        $report->setFileUrl('/reports/legacy_report.csv');

        self::assertSame($legacyFile, $storage->resolveAbsolutePath($report));
    }

    public function testResolveAbsolutePathReturnsNullForMissingOrTraversalFile(): void
    {
        $storage = new ReportStorage($this->tempProjectDir);
        $report = new Report();
        $report->setFileUrl('..');

        self::assertNull($storage->resolveAbsolutePath($report));
    }

    public function testDeleteRemovesStoredFile(): void
    {
        $storage = new ReportStorage($this->tempProjectDir);
        $filePath = $storage->prepareFilePath('delete_me.xlsx');
        file_put_contents($filePath, 'xlsx-content');

        $report = new Report();
        $report->setFileUrl('delete_me.xlsx');

        $storage->delete($report);

        self::assertFileDoesNotExist($filePath);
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
            $full = $dir . '/' . $item;
            if (is_dir($full)) {
                $this->removeDirectory($full);
            } else {
                unlink($full);
            }
        }
        rmdir($dir);
    }
}
