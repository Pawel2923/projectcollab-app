<?php

declare(strict_types=1);

namespace App\Service\Account;

use App\Service\Image\SquareImageProcessor;
use InvalidArgumentException;
use Psr\Log\LoggerInterface;
use RuntimeException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Uid\Uuid;

readonly class ProfileImageStorage
{
    private const string STORED_FILENAME_PATTERN = '/^user-[1-9]\d*-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/i';

    public function __construct(
        #[Autowire('%app.profile_image_storage_dir%')]
        private string $storageDirectory,
        private LoggerInterface $logger,
    ) {
    }

    public function store(int $userId, string $webpBytes): string
    {
        if ($userId <= 0) {
            throw new InvalidArgumentException('User ID must be a positive integer.');
        }

        $directory = $this->ensureStorageDirectory();
        $filename = sprintf('user-%d-%s.%s', $userId, Uuid::v4()->toRfc4122(), SquareImageProcessor::OUTPUT_EXTENSION);
        $targetPath = $directory . DIRECTORY_SEPARATOR . $filename;
        $tempPath = $directory . DIRECTORY_SEPARATOR . '.' . $filename . '.tmp';

        $written = file_put_contents($tempPath, $webpBytes, LOCK_EX);
        if ($written === false || $written !== strlen($webpBytes)) {
            if (is_file($tempPath)) {
                @unlink($tempPath);
            }
            throw new RuntimeException('Failed to write profile image to storage.');
        }

        if (!rename($tempPath, $targetPath)) {
            @unlink($tempPath);
            throw new RuntimeException('Failed to finalize profile image in storage.');
        }

        @chmod($targetPath, 0640);

        return $filename;
    }

    public function resolveAbsolutePath(?string $storedFilename): ?string
    {
        if ($storedFilename === null || $storedFilename === '') {
            return null;
        }

        $filename = basename($storedFilename);
        if ($filename !== $storedFilename || preg_match(self::STORED_FILENAME_PATTERN, $filename) !== 1) {
            $this->logger->warning('Rejected invalid profile image filename during path resolution.', [
                'filename' => $storedFilename,
            ]);
            return null;
        }

        $realRoot = realpath($this->storageDirectory);
        if ($realRoot === false || !is_dir($realRoot)) {
            return null;
        }

        $candidate = $realRoot . DIRECTORY_SEPARATOR . $filename;
        $realPath = realpath($candidate);
        if ($realPath === false || !is_file($realPath)) {
            return null;
        }

        $expectedPrefix = rtrim($realRoot, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
        if (!str_starts_with($realPath, $expectedPrefix)) {
            $this->logger->warning('Rejected profile image path escaping storage root.', [
                'filename' => $storedFilename,
            ]);
            return null;
        }

        return $realPath;
    }

    /**
     * Deletes a previously stored profile image without blocking or failing the caller if missing.
     */
    public function deleteNonBlocking(?string $storedFilename, ?int $userId = null): void
    {
        if ($storedFilename === null || $storedFilename === '') {
            return;
        }

        $absolutePath = $this->resolveAbsolutePath($storedFilename);
        if ($absolutePath === null) {
            $this->logger->warning('Profile image file was missing during deletion.', [
                'userId' => $userId,
                'filename' => $storedFilename,
            ]);
            return;
        }

        if (!@unlink($absolutePath)) {
            $this->logger->warning('Failed to delete profile image file.', [
                'userId' => $userId,
                'filename' => $storedFilename,
            ]);
        }
    }

    /**
     * Returns all managed profile image files currently present in storage with their mtime.
     *
     * @return list<array{filename: string, absolutePath: string, mtime: int}>
     */
    public function listStoredFiles(): array
    {
        $realRoot = realpath($this->storageDirectory);
        if ($realRoot === false || !is_dir($realRoot)) {
            return [];
        }

        $entries = @scandir($realRoot);
        if ($entries === false) {
            return [];
        }

        $expectedPrefix = rtrim($realRoot, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
        $files = [];

        foreach ($entries as $entry) {
            if ($entry === '.' || $entry === '..') {
                continue;
            }

            if (preg_match(self::STORED_FILENAME_PATTERN, $entry) !== 1) {
                continue;
            }

            $realPath = realpath($realRoot . DIRECTORY_SEPARATOR . $entry);
            if ($realPath === false || !is_file($realPath) || !str_starts_with($realPath, $expectedPrefix)) {
                continue;
            }

            $mtime = filemtime($realPath);
            $files[] = [
                'filename' => $entry,
                'absolutePath' => $realPath,
                'mtime' => $mtime === false ? 0 : $mtime,
            ];
        }

        return $files;
    }

    private function ensureStorageDirectory(): string
    {
        if (!is_dir($this->storageDirectory) && !mkdir($this->storageDirectory, 0750, true) && !is_dir($this->storageDirectory)) {
            throw new RuntimeException(sprintf('Profile image storage directory "%s" could not be created.', $this->storageDirectory));
        }

        $realRoot = realpath($this->storageDirectory);
        if ($realRoot === false) {
            throw new RuntimeException('Profile image storage directory could not be resolved.');
        }

        return $realRoot;
    }
}
