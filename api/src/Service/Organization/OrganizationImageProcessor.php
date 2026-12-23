<?php

declare(strict_types=1);

namespace App\Service\Organization;

use App\Exception\InvalidOrganizationImageException;
use finfo;
use GdImage;
use Symfony\Component\HttpFoundation\File\UploadedFile;

final readonly class OrganizationImageProcessor
{
    public const int MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;
    public const int MAX_DIMENSION_PX = 4096;
    public const int OUTPUT_SIZE_PX = 80;
    public const string OUTPUT_MIME_TYPE = 'image/webp';
    public const string OUTPUT_EXTENSION = 'webp';

    /** @var list<string> */
    public const array ALLOWED_MIME_TYPES = [
        'image/png',
        'image/jpeg',
        'image/webp',
    ];

    public function processUploadedFile(UploadedFile $uploadedFile): OrganizationImageResult
    {
        if (!$uploadedFile->isValid()) {
            throw new InvalidOrganizationImageException(
                'The uploaded image file is invalid or incomplete.',
                InvalidOrganizationImageException::CODE_INVALID_IMAGE,
                400,
            );
        }

        $fileSize = $uploadedFile->getSize();
        if ($fileSize === false || $fileSize <= 0) {
            throw new InvalidOrganizationImageException(
                'The uploaded image file cannot be empty.',
                InvalidOrganizationImageException::CODE_EMPTY_FILE,
                422,
            );
        }

        if ($fileSize > self::MAX_FILE_SIZE_BYTES) {
            throw new InvalidOrganizationImageException(
                'Organization image must not exceed 2 MB.',
                InvalidOrganizationImageException::CODE_FILE_TOO_LARGE,
                413,
            );
        }

        $pathname = $uploadedFile->getPathname();
        $contents = file_get_contents($pathname);
        if ($contents === false || $contents === '') {
            throw new InvalidOrganizationImageException(
                'Could not read the uploaded image file.',
                InvalidOrganizationImageException::CODE_INVALID_IMAGE,
                422,
            );
        }

        return $this->processBytes($contents);
    }

    public function processBytes(string $contents): OrganizationImageResult
    {
        $byteLength = strlen($contents);
        if ($byteLength === 0) {
            throw new InvalidOrganizationImageException(
                'The uploaded image file cannot be empty.',
                InvalidOrganizationImageException::CODE_EMPTY_FILE,
                422,
            );
        }

        if ($byteLength > self::MAX_FILE_SIZE_BYTES) {
            throw new InvalidOrganizationImageException(
                'Organization image must not exceed 2 MB.',
                InvalidOrganizationImageException::CODE_FILE_TOO_LARGE,
                413,
            );
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $detectedMime = $finfo->buffer($contents);
        if ($detectedMime === 'image/apng') {
            throw new InvalidOrganizationImageException(
                'Animated PNG images are not supported.',
                InvalidOrganizationImageException::CODE_ANIMATED_NOT_SUPPORTED,
                422,
            );
        }

        if (!is_string($detectedMime) || !in_array($detectedMime, self::ALLOWED_MIME_TYPES, true)) {
            throw new InvalidOrganizationImageException(
                'Organization image must be a PNG, JPEG, or WebP file.',
                InvalidOrganizationImageException::CODE_UNSUPPORTED_TYPE,
                415,
            );
        }

        if ($detectedMime === 'image/png' && $this->isAnimatedPng($contents)) {
            throw new InvalidOrganizationImageException(
                'Animated PNG images are not supported.',
                InvalidOrganizationImageException::CODE_ANIMATED_NOT_SUPPORTED,
                422,
            );
        }

        if ($detectedMime === 'image/webp' && $this->isAnimatedWebp($contents)) {
            throw new InvalidOrganizationImageException(
                'Animated WebP images are not supported.',
                InvalidOrganizationImageException::CODE_ANIMATED_NOT_SUPPORTED,
                422,
            );
        }

        $imageInfo = @getimagesizefromstring($contents);
        if (!is_array($imageInfo)) {
            throw new InvalidOrganizationImageException(
                'The uploaded file is not a valid image.',
                InvalidOrganizationImageException::CODE_INVALID_IMAGE,
                422,
            );
        }

        $width = (int) $imageInfo[0];
        $height = (int) $imageInfo[1];
        if ($width <= 0 || $height <= 0) {
            throw new InvalidOrganizationImageException(
                'The uploaded image has invalid dimensions.',
                InvalidOrganizationImageException::CODE_INVALID_IMAGE,
                422,
            );
        }

        if ($width > self::MAX_DIMENSION_PX || $height > self::MAX_DIMENSION_PX) {
            throw new InvalidOrganizationImageException(
                sprintf('Image dimensions must not exceed %dx%d px.', self::MAX_DIMENSION_PX, self::MAX_DIMENSION_PX),
                InvalidOrganizationImageException::CODE_DIMENSIONS_TOO_LARGE,
                422,
            );
        }

        if ($width !== $height) {
            throw new InvalidOrganizationImageException(
                'Organization image must have a 1:1 aspect ratio.',
                InvalidOrganizationImageException::CODE_INVALID_ASPECT_RATIO,
                422,
            );
        }

        $sourceImage = $this->decodeImage($contents, $detectedMime);
        if (!$sourceImage instanceof GdImage) {
            throw new InvalidOrganizationImageException(
                'The uploaded file could not be decoded as an image.',
                InvalidOrganizationImageException::CODE_INVALID_IMAGE,
                422,
            );
        }

        $targetImage = imagecreatetruecolor(self::OUTPUT_SIZE_PX, self::OUTPUT_SIZE_PX);
        if (!$targetImage instanceof GdImage) {
            throw new InvalidOrganizationImageException(
                'Failed to allocate output image buffer.',
                InvalidOrganizationImageException::CODE_PROCESSING_FAILED,
                500,
            );
        }

        imagealphablending($targetImage, false);
        imagesavealpha($targetImage, true);
        $transparent = imagecolorallocatealpha($targetImage, 0, 0, 0, 127);
        if ($transparent !== false) {
            imagefill($targetImage, 0, 0, $transparent);
        }

        $resampled = imagecopyresampled(
            $targetImage,
            $sourceImage,
            0,
            0,
            0,
            0,
            self::OUTPUT_SIZE_PX,
            self::OUTPUT_SIZE_PX,
            $width,
            $height,
        );
        unset($sourceImage);

        if (!$resampled) {
            throw new InvalidOrganizationImageException(
                'Failed to resize the organization image.',
                InvalidOrganizationImageException::CODE_PROCESSING_FAILED,
                500,
            );
        }

        ob_start();
        $encoded = imagewebp($targetImage, null, 85);
        $webpBytes = ob_get_clean();

        if (!$encoded || !is_string($webpBytes) || $webpBytes === '') {
            throw new InvalidOrganizationImageException(
                'Failed to re-encode the organization image.',
                InvalidOrganizationImageException::CODE_PROCESSING_FAILED,
                500,
            );
        }

        $version = substr(hash('sha256', $webpBytes . random_bytes(8)), 0, 16);

        return new OrganizationImageResult($webpBytes, $version);
    }

    private function decodeImage(string $contents, string $mimeType): ?GdImage
    {
        return match ($mimeType) {
            'image/png', 'image/jpeg', 'image/webp' => @imagecreatefromstring($contents) ?: null,
            default => null,
        };
    }

    /**
     * Detects APNG by checking for an `acTL` (Animation Control) chunk.
     */
    private function isAnimatedPng(string $contents): bool
    {
        // PNG signature is 8 bytes
        if (strlen($contents) < 8 || substr($contents, 0, 8) !== "\x89PNG\r\n\x1a\n") {
            return false;
        }

        $offset = 8;
        $length = strlen($contents);

        while ($offset + 8 <= $length) {
            $chunkLengthData = unpack('Nlen', substr($contents, $offset, 4));
            if ($chunkLengthData === false) {
                break;
            }
            $chunkLength = (int) $chunkLengthData['len'];
            $chunkType = substr($contents, $offset + 4, 4);

            if ($chunkType === 'acTL') {
                return true;
            }

            if ($chunkType === 'IDAT' || $chunkType === 'IEND') {
                return false;
            }

            $offset += 12 + $chunkLength;
        }

        return false;
    }

    /**
     * Detects animated WebP by inspecting VP8X animation flag (bit 1 = 0x02) or ANIM chunk.
     */
    private function isAnimatedWebp(string $contents): bool
    {
        if (strlen($contents) < 20) {
            return false;
        }

        if (substr($contents, 0, 4) !== 'RIFF' || substr($contents, 8, 4) !== 'WEBP') {
            return false;
        }

        $offset = 12;
        $length = strlen($contents);

        while ($offset + 8 <= $length) {
            $fourCc = substr($contents, $offset, 4);
            $chunkSizeData = unpack('Vsize', substr($contents, $offset + 4, 4));
            if ($chunkSizeData === false) {
                break;
            }
            $chunkSize = (int) $chunkSizeData['size'];

            if ($fourCc === 'ANIM') {
                return true;
            }

            if ($fourCc === 'VP8X' && $offset + 9 <= $length) {
                $flags = ord($contents[$offset + 8]);
                if (($flags & 0x02) === 0x02) {
                    return true;
                }
            }

            // RIFF chunks are padded to even byte boundaries
            $offset += 8 + $chunkSize + ($chunkSize % 2);
        }

        return false;
    }
}
