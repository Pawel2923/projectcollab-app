<?php

declare(strict_types=1);

namespace App\Service\Attachment;

use App\Entity\Attachment;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\String\Slugger\SluggerInterface;

readonly class AttachmentStorage
{
    public const int MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

    private const string PRIVATE_SUBDIR = '/var/storage/attachments';
    private const string LEGACY_PUBLIC_SUBDIR = '/public/media';

    public function __construct(
        #[Autowire('%kernel.project_dir%')]
        private string $projectDir,
        private SluggerInterface $slugger,
    ) {
    }

    public function store(UploadedFile $uploadedFile): string
    {
        $originalFilename = pathinfo($uploadedFile->getClientOriginalName(), PATHINFO_FILENAME);
        $safeFilename = (string) $this->slugger->slug($originalFilename ?: 'attachment');
        $extension = $uploadedFile->guessExtension()
            ?: pathinfo($uploadedFile->getClientOriginalName(), PATHINFO_EXTENSION)
            ?: 'bin';
        $safeExtension = preg_replace('/[^a-zA-Z0-9]/', '', $extension) ?: 'bin';
        $newFilename = sprintf('%s-%s.%s', $safeFilename, uniqid('', true), $safeExtension);

        $directory = $this->getPrivateDirectory();
        if (!is_dir($directory) && !mkdir($directory, 0750, true) && !is_dir($directory)) {
            throw new \RuntimeException(sprintf('Attachment storage directory "%s" could not be created.', $directory));
        }

        $uploadedFile->move($directory, $newFilename);

        return $newFilename;
    }

    public function resolveAbsolutePath(Attachment $attachment): ?string
    {
        $storedPath = $attachment->getPath();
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

        if (str_starts_with($storedPath, '/media/')) {
            $legacyPath = $this->projectDir . self::LEGACY_PUBLIC_SUBDIR . '/' . $filename;
            if (is_file($legacyPath)) {
                return $legacyPath;
            }
        }

        return null;
    }

    public function delete(Attachment $attachment): void
    {
        $absolutePath = $this->resolveAbsolutePath($attachment);
        if ($absolutePath !== null && is_file($absolutePath)) {
            unlink($absolutePath);
        }
    }

    private function getPrivateDirectory(): string
    {
        return $this->projectDir . self::PRIVATE_SUBDIR;
    }
}
