<?php

declare(strict_types=1);

namespace App\Tests\Service\Account;

use App\Service\Account\ProfileImageStorage;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

final class ProfileImageStorageTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . '/profile_image_storage_test_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);
    }

    protected function tearDown(): void
    {
        if (is_dir($this->tempDir)) {
            $files = glob($this->tempDir . '/*') ?: [];
            foreach ($files as $file) {
                @unlink($file);
            }
            @rmdir($this->tempDir);
        }
    }

    public function testStoresFileAssociatedWithUserIdAndUuidV4NameAndResolvesPath(): void
    {
        $logger = $this->createStub(LoggerInterface::class);
        $storage = new ProfileImageStorage($this->tempDir, $logger);

        $filename = $storage->store(42, 'fake-webp-bytes');

        self::assertMatchesRegularExpression(
            '/^user-42-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/',
            $filename,
        );
        $resolved = $storage->resolveAbsolutePath($filename);
        self::assertNotNull($resolved);
        self::assertSame('fake-webp-bytes', file_get_contents($resolved));
    }

    public function testRejectsNonPositiveUserId(): void
    {
        $logger = $this->createStub(LoggerInterface::class);
        $storage = new ProfileImageStorage($this->tempDir, $logger);

        $this->expectException(InvalidArgumentException::class);
        $storage->store(0, 'fake-webp-bytes');
    }

    public function testRejectsPathTraversalAndInvalidFilenames(): void
    {
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::atLeastOnce())->method('warning');

        $storage = new ProfileImageStorage($this->tempDir, $logger);

        self::assertNull($storage->resolveAbsolutePath('../secret.webp'));
        self::assertNull($storage->resolveAbsolutePath('/etc/passwd'));
        self::assertNull($storage->resolveAbsolutePath('11111111-1111-4111-8111-111111111111.webp'));
        self::assertNull($storage->resolveAbsolutePath('user-0-11111111-1111-4111-8111-111111111111.webp'));
        self::assertNull($storage->resolveAbsolutePath('not-a-uuid.webp'));
    }

    public function testDeleteNonBlockingRemovesExistingFile(): void
    {
        $logger = $this->createStub(LoggerInterface::class);
        $storage = new ProfileImageStorage($this->tempDir, $logger);

        $filename = $storage->store(42, 'to-delete');
        $storage->deleteNonBlocking($filename, 42);

        self::assertNull($storage->resolveAbsolutePath($filename));
    }

    public function testDeleteNonBlockingLogsWarningAndDoesNotThrowWhenFileMissing(): void
    {
        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::once())->method('warning');

        $storage = new ProfileImageStorage($this->tempDir, $logger);

        $storage->deleteNonBlocking('user-99-11111111-1111-4111-8111-111111111111.webp', 99);
    }

    public function testListStoredFilesReturnsOnlyManagedWebpFiles(): void
    {
        $logger = $this->createStub(LoggerInterface::class);
        $storage = new ProfileImageStorage($this->tempDir, $logger);

        $filename = $storage->store(7, 'managed');
        file_put_contents($this->tempDir . '/ignored.txt', 'ignore me');
        file_put_contents($this->tempDir . '/11111111-1111-4111-8111-111111111111.webp', 'wrong pattern');

        $listed = $storage->listStoredFiles();

        self::assertCount(1, $listed);
        self::assertSame($filename, $listed[0]['filename']);
    }
}
