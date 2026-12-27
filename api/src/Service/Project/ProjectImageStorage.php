<?php

declare(strict_types=1);

namespace App\Service\Project;

use InvalidArgumentException;
use Psr\Log\LoggerInterface;
use RuntimeException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\Uid\Uuid;

readonly class ProjectImageStorage
{
    private const string STORED_PATH_PATTERN = '/^([1-9]\d*)\/([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp)$/i';
    private const string ORG_DIR_PATTERN = '/^[1-9]\d*$/';
    private const string STORED_FILENAME_PATTERN = '/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/i';

    public function __construct(
        #[Autowire('%app.organization_image_storage_dir%')]
        private string $storageDirectory,
        private LoggerInterface $logger,
    ) {
    }

    public function store(int $organizationId, string $webpBytes): string
    {
        if ($organizationId <= 0) {
            throw new InvalidArgumentException('Organization ID must be a positive integer.');
        }

        $orgDirectory = $this->ensureOrganizationDirectory($organizationId);
        $filename = sprintf('%s.%s', Uuid::v4()->toRfc4122(), ProjectImageProcessor::OUTPUT_EXTENSION);
        $targetPath = $orgDirectory . DIRECTORY_SEPARATOR . $filename;
        $tempPath = $orgDirectory . DIRECTORY_SEPARATOR . '.' . $filename . '.tmp';

        $written = file_put_contents($tempPath, $webpBytes, LOCK_EX);
        if ($written === false || $written !== strlen($webpBytes)) {
            if (is_file($tempPath)) {
                @unlink($tempPath);
            }
            throw new RuntimeException('Failed to write project image to storage.');
        }

        if (!rename($tempPath, $targetPath)) {
            @unlink($tempPath);
            throw new RuntimeException('Failed to finalize project image in storage.');
        }

        @chmod($targetPath, 0640);

        return sprintf('%d/%s', $organizationId, $filename);
    }

    public function resolveAbsolutePath(?string $storedPath, ?int $expectedOrganizationId = null): ?string
    {
        if ($storedPath === null || $storedPath === '') {
            return null;
        }

        $matches = [];
        if (preg_match(self::STORED_PATH_PATTERN, $storedPath, $matches) !== 1) {
            $this->logger->warning('Rejected invalid project image path during resolution.', [
                'path' => $storedPath,
            ]);
            return null;
        }

        $orgId = (int) $matches[1];
        $filename = $matches[2];

        if ($expectedOrganizationId !== null && $orgId !== $expectedOrganizationId) {
            $this->logger->warning('Rejected project image path with mismatched organization ID.', [
                'path' => $storedPath,
                'expectedOrganizationId' => $expectedOrganizationId,
            ]);
            return null;
        }

        $realRoot = realpath($this->storageDirectory);
        if ($realRoot === false || !is_dir($realRoot)) {
            return null;
        }

        $orgDir = $realRoot . DIRECTORY_SEPARATOR . $orgId;
        $realOrgDir = realpath($orgDir);
        if ($realOrgDir === false || !is_dir($realOrgDir)) {
            return null;
        }

        $expectedRootPrefix = rtrim($realRoot, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
        if (!str_starts_with($realOrgDir, $expectedRootPrefix)) {
            $this->logger->warning('Rejected project image organization directory escaping storage root.', [
                'path' => $storedPath,
            ]);
            return null;
        }

        $candidate = $realOrgDir . DIRECTORY_SEPARATOR . $filename;
        $realPath = realpath($candidate);
        if ($realPath === false || !is_file($realPath)) {
            return null;
        }

        $expectedOrgPrefix = rtrim($realOrgDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
        if (!str_starts_with($realPath, $expectedOrgPrefix)) {
            $this->logger->warning('Rejected project image path escaping organization storage directory.', [
                'path' => $storedPath,
            ]);
            return null;
        }

        return $realPath;
    }

    /**
     * Deletes a previously stored image without blocking or failing the caller if missing.
     */
    public function deleteNonBlocking(?string $storedPath, ?int $projectId = null): void
    {
        if ($storedPath === null || $storedPath === '') {
            return;
        }

        $absolutePath = $this->resolveAbsolutePath($storedPath);
        if ($absolutePath === null) {
            $this->logger->warning('Project image file was missing during deletion.', [
                'projectId' => $projectId,
                'path' => $storedPath,
            ]);
            return;
        }

        if (!@unlink($absolutePath)) {
            $this->logger->warning('Failed to delete project image file.', [
                'projectId' => $projectId,
                'path' => $storedPath,
            ]);
        }
    }

    /**
     * Returns all managed project image files currently present in organization subdirectories with their mtime.
     *
     * @return list<array{relativePath: string, absolutePath: string, mtime: int}>
     */
    public function listStoredFiles(): array
    {
        $realRoot = realpath($this->storageDirectory);
        if ($realRoot === false || !is_dir($realRoot)) {
            return [];
        }

        $orgEntries = @scandir($realRoot);
        if ($orgEntries === false) {
            return [];
        }

        $expectedRootPrefix = rtrim($realRoot, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
        $files = [];

        foreach ($orgEntries as $orgEntry) {
            if ($orgEntry === '.' || $orgEntry === '..' || preg_match(self::ORG_DIR_PATTERN, $orgEntry) !== 1) {
                continue;
            }

            $realOrgDir = realpath($realRoot . DIRECTORY_SEPARATOR . $orgEntry);
            if ($realOrgDir === false || !is_dir($realOrgDir) || !str_starts_with($realOrgDir, $expectedRootPrefix)) {
                continue;
            }

            $entries = @scandir($realOrgDir);
            if ($entries === false) {
                continue;
            }

            $expectedOrgPrefix = rtrim($realOrgDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
            foreach ($entries as $entry) {
                if ($entry === '.' || $entry === '..' || preg_match(self::STORED_FILENAME_PATTERN, $entry) !== 1) {
                    continue;
                }

                $realPath = realpath($realOrgDir . DIRECTORY_SEPARATOR . $entry);
                if ($realPath === false || !is_file($realPath) || !str_starts_with($realPath, $expectedOrgPrefix)) {
                    continue;
                }

                $mtime = filemtime($realPath);
                $files[] = [
                    'relativePath' => sprintf('%s/%s', $orgEntry, $entry),
                    'absolutePath' => $realPath,
                    'mtime' => $mtime === false ? 0 : $mtime,
                ];
            }
        }

        return $files;
    }

    private function ensureOrganizationDirectory(int $organizationId): string
    {
        $orgDirectory = rtrim($this->storageDirectory, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . $organizationId;
        if (!is_dir($orgDirectory) && !mkdir($orgDirectory, 0750, true) && !is_dir($orgDirectory)) {
            throw new RuntimeException(sprintf('Project image storage directory "%s" could not be created.', $orgDirectory));
        }

        $realRoot = realpath($this->storageDirectory);
        $realOrgDir = realpath($orgDirectory);
        if ($realRoot === false || $realOrgDir === false) {
            throw new RuntimeException('Project image storage directory could not be resolved.');
        }

        $expectedRootPrefix = rtrim($realRoot, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
        if (!str_starts_with($realOrgDir, $expectedRootPrefix)) {
            throw new RuntimeException('Project image storage directory escapes storage root.');
        }

        return $realOrgDir;
    }
}
