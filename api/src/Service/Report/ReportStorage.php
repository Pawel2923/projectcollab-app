<?php

declare(strict_types=1);

namespace App\Service\Report;

use App\Entity\Report;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

readonly class ReportStorage
{
    private const string PRIVATE_SUBDIR = '/var/storage/reports';
    private const string LEGACY_PUBLIC_SUBDIR = '/public/reports';

    public function __construct(
        #[Autowire('%kernel.project_dir%')]
        private string $projectDir,
    ) {
    }

    public function prepareFilePath(string $filename): string
    {
        $safeFilename = basename($filename);
        if ($safeFilename === '' || $safeFilename === '.' || $safeFilename === '..') {
            throw new \InvalidArgumentException('Invalid report filename.');
        }

        $directory = $this->getPrivateDirectory();
        if (!is_dir($directory) && !mkdir($directory, 0750, true) && !is_dir($directory)) {
            throw new \RuntimeException(sprintf('Report storage directory "%s" could not be created.', $directory));
        }

        return $directory . '/' . $safeFilename;
    }

    public function resolveAbsolutePath(Report $report): ?string
    {
        $storedPath = $report->getFileUrl() ?: $report->getName();
        if ($storedPath === null || $storedPath === '') {
            return null;
        }

        $filename = basename($storedPath);
        if ($filename === '' || $filename === '.' || $filename === '..') {
            return null;
        }

        $privatePath = $this->getPrivateDirectory() . '/' . $filename;
        if (is_file($privatePath)) {
            return $privatePath;
        }

        if (str_starts_with($storedPath, '/reports/')) {
            $legacyPath = $this->projectDir . self::LEGACY_PUBLIC_SUBDIR . '/' . $filename;
            if (is_file($legacyPath)) {
                return $legacyPath;
            }
        }

        return null;
    }

    public function delete(Report $report): void
    {
        $absolutePath = $this->resolveAbsolutePath($report);
        if ($absolutePath !== null && is_file($absolutePath)) {
            unlink($absolutePath);
        }
    }

    private function getPrivateDirectory(): string
    {
        return $this->projectDir . self::PRIVATE_SUBDIR;
    }
}
