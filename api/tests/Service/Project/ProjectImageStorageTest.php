<?php

declare(strict_types=1);

namespace App\Tests\Service\Project;

use App\Service\Project\ProjectImageStorage;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

final class ProjectImageStorageTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . '/project_image_storage_test_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);
    }

    protected function tearDown(): void
    {
        $this->removeDirectory($this->tempDir);
    }

    public function testStoresFileUnderOrganizationSubdirectoryWithUuidV4Name(): void
    {
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));

        $relativePath = $storage->store(12, 'fake-webp-bytes');

        self::assertMatchesRegularExpression(
            '/^12\/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/',
            $relativePath,
        );
        $resolved = $storage->resolveAbsolutePath($relativePath, 12);
        self::assertNotNull($resolved);
        self::assertSame('fake-webp-bytes', file_get_contents($resolved));
    }

    public function testRejectsNonPositiveOrganizationId(): void
    {
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));

        $this->expectException(InvalidArgumentException::class);
        $storage->store(0, 'bytes');
    }

    public function testRejectsPathTraversalInvalidPathsAndMismatchedOrganizationId(): void
    {
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::atLeastOnce())->method('warning');

        $storage = new ProjectImageStorage($this->tempDir, $logger);
        $storedPath = $storage->store(12, 'bytes');

        self::assertNull($storage->resolveAbsolutePath('../secret.webp'));
        self::assertNull($storage->resolveAbsolutePath('/etc/passwd'));
        self::assertNull($storage->resolveAbsolutePath('11111111-1111-4111-8111-111111111111.webp'));
        self::assertNull($storage->resolveAbsolutePath('12/../13/11111111-1111-4111-8111-111111111111.webp'));
        self::assertNull($storage->resolveAbsolutePath($storedPath, 99));
    }

    public function testDeleteNonBlockingRemovesExistingFile(): void
    {
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));

        $relativePath = $storage->store(12, 'to-delete');
        $storage->deleteNonBlocking($relativePath, 42);

        self::assertNull($storage->resolveAbsolutePath($relativePath, 12));
    }

    public function testDeleteNonBlockingLogsWarningAndDoesNotThrowWhenFileMissing(): void
    {
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::once())->method('warning');

        $storage = new ProjectImageStorage($this->tempDir, $logger);

        $storage->deleteNonBlocking('12/11111111-1111-4111-8111-111111111111.webp', 99);
    }

    public function testListStoredFilesReturnsOnlyProjectImagesInsideNumericOrgDirs(): void
    {
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));

        $orgLogoFilename = '22222222-2222-4222-8222-222222222222.webp';
        file_put_contents($this->tempDir . '/' . $orgLogoFilename, 'org-logo');
        mkdir($this->tempDir . '/not-a-number', 0750, true);
        file_put_contents($this->tempDir . '/not-a-number/' . $orgLogoFilename, 'ignored');

        $projectPath = $storage->store(12, 'project-image');
        file_put_contents($this->tempDir . '/12/ignored.txt', 'ignore me');

        $listed = $storage->listStoredFiles();

        self::assertCount(1, $listed);
        self::assertSame($projectPath, $listed[0]['relativePath']);
    }

    private function removeDirectory(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }
        $entries = scandir($dir) ?: [];
        foreach ($entries as $entry) {
            if ($entry === '.' || $entry === '..') {
                continue;
            }
            $path = $dir . '/' . $entry;
            if (is_dir($path)) {
                $this->removeDirectory($path);
            } else {
                @unlink($path);
            }
        }
        @rmdir($dir);
    }
}
