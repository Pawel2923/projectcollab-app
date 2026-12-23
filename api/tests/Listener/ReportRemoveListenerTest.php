<?php

declare(strict_types=1);

namespace App\Tests\Listener;

use App\Entity\Project;
use App\Entity\Report;
use App\Listener\ReportRemoveListener;
use App\Service\Report\ReportStorage;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Event\PostRemoveEventArgs;
use PHPUnit\Framework\TestCase;

final class ReportRemoveListenerTest extends TestCase
{
    private string $tempProjectDir;

    protected function setUp(): void
    {
        $this->tempProjectDir = sys_get_temp_dir() . '/report-remove-listener-test-' . bin2hex(random_bytes(6));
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

    public function testPostRemoveDeletesReportFile(): void
    {
        $storage = new ReportStorage($this->tempProjectDir);
        $filePath = $storage->prepareFilePath('remove_me.pdf');
        file_put_contents($filePath, 'pdf');

        $report = (new Report())->setName('remove_me.pdf')->setFileUrl('remove_me.pdf');

        $listener = new ReportRemoveListener($storage);
        $listener->postRemove(new PostRemoveEventArgs($report, $this->createStub(EntityManagerInterface::class)));

        self::assertFileDoesNotExist($filePath);
    }

    public function testPostRemoveIgnoresNonReportEntities(): void
    {
        $storage = new ReportStorage($this->tempProjectDir);
        $filePath = $storage->prepareFilePath('keep_me.pdf');
        file_put_contents($filePath, 'pdf');

        $listener = new ReportRemoveListener($storage);
        $listener->postRemove(new PostRemoveEventArgs(new Project(), $this->createStub(EntityManagerInterface::class)));

        self::assertFileExists($filePath);
    }
}
