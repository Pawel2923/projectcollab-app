<?php

declare(strict_types=1);

namespace App\Service\Image;

use Symfony\Component\HttpFoundation\File\UploadedFile;
use Throwable;

final readonly class SquareImageProcessor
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

    public const string CODE_EMPTY_FILE = 'IMAGE_EMPTY_FILE';
    public const string CODE_FILE_TOO_LARGE = 'IMAGE_FILE_TOO_LARGE';
    public const string CODE_UNSUPPORTED_TYPE = 'IMAGE_UNSUPPORTED_TYPE';
    public const string CODE_INVALID_IMAGE = 'IMAGE_INVALID';
    public const string CODE_DIMENSIONS_TOO_LARGE = 'IMAGE_DIMENSIONS_TOO_LARGE';
    public const string CODE_INVALID_ASPECT_RATIO = 'IMAGE_INVALID_ASPECT_RATIO';
    public const string CODE_ANIMATED_NOT_SUPPORTED = 'IMAGE_ANIMATED_NOT_SUPPORTED';
    public const string CODE_PROCESSING_FAILED = 'IMAGE_PROCESSING_FAILED';

    /**
     * @param callable(string, string, int): Throwable $exceptionFactory
     */
    public function processUploadedFile(
        UploadedFile $uploadedFile,
        string $subjectLabel,
        callable $exceptionFactory,
    ): SquareImageResult {
        if (!$uploadedFile->isValid()) {
            throw $exceptionFactory('The uploaded image file is invalid or incomplete.', self::CODE_INVALID_IMAGE, 400);
        }

        $fileSize = $uploadedFile->getSize();
        if ($fileSize === false || $fileSize <= 0) {
            throw $exceptionFactory('The uploaded image file cannot be empty.', self::CODE_EMPTY_FILE, 422);
        }

        if ($fileSize > self::MAX_FILE_SIZE_BYTES) {
            throw $exceptionFactory(sprintf('%s must not exceed 2 MB.', $subjectLabel), self::CODE_FILE_TOO_LARGE, 413);
        }

        $pathname = $uploadedFile->getPathname();
        $contents = file_get_contents($pathname);
        if ($contents === false || $contents === '') {
            throw $exceptionFactory('Could not read the uploaded image file.', self::CODE_INVALID_IMAGE, 422);
        }

        return $this->processBytes($contents, $subjectLabel, $exceptionFactory);
    }

    /**
     * @param callable(string, string, int): Throwable $exceptionFactory
     */
    public function processBytes(
        string $contents,
        string $subjectLabel,
        callable $exceptionFactory,
    ): SquareImageResult {
        $byteLength = strlen($contents);
        if ($byteLength === 0) {
            throw $exceptionFactory('The uploaded image file cannot be empty.', self::CODE_EMPTY_FILE, 422);
        }

        if ($byteLength > self::MAX_FILE_SIZE_BYTES) {
            throw $exceptionFactory(sprintf('%s must not exceed 2 MB.', $subjectLabel), self::CODE_FILE_TOO_LARGE, 413);
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $detectedMime = $finfo->buffer($contents);
        if ($detectedMime === 'image/apng') {
            throw $exceptionFactory('Animated PNG images are not supported.', self::CODE_ANIMATED_NOT_SUPPORTED, 422);
        }

        if (!is_string($detectedMime) || !in_array($detectedMime, self::ALLOWED_MIME_TYPES, true)) {
            throw $exceptionFactory(sprintf('%s must be a PNG, JPEG, or WebP file.', $subjectLabel), self::CODE_UNSUPPORTED_TYPE, 415);
        }

        if ($detectedMime === 'image/png' && $this->isAnimatedPng($contents)) {
            throw $exceptionFactory('Animated PNG images are not supported.', self::CODE_ANIMATED_NOT_SUPPORTED, 422);
        }

        if ($detectedMime === 'image/webp' && $this->isAnimatedWebp($contents)) {
            throw $exceptionFactory('Animated WebP images are not supported.', self::CODE_ANIMATED_NOT_SUPPORTED, 422);
        }

        $imageInfo = @getimagesizefromstring($contents);
        if (!is_array($imageInfo)) {
            throw $exceptionFactory('The uploaded file is not a valid image.', self::CODE_INVALID_IMAGE, 422);
        }

        $width = (int) $imageInfo[0];
        $height = (int) $imageInfo[1];
        if ($width <= 0 || $height <= 0) {
            throw $exceptionFactory('The uploaded image has invalid dimensions.', self::CODE_INVALID_IMAGE, 422);
        }

        if ($width > self::MAX_DIMENSION_PX || $height > self::MAX_DIMENSION_PX) {
            throw $exceptionFactory(
                sprintf('Image dimensions must not exceed %dx%d px.', self::MAX_DIMENSION_PX, self::MAX_DIMENSION_PX),
                self::CODE_DIMENSIONS_TOO_LARGE,
                422,
            );
        }

        if ($width !== $height) {
            throw $exceptionFactory(sprintf('%s must have a 1:1 aspect ratio.', $subjectLabel), self::CODE_INVALID_ASPECT_RATIO, 422);
        }

        $sourceImage = $this->decodeImage($contents, $detectedMime);
        if (!$sourceImage instanceof \GdImage) {
            throw $exceptionFactory('The uploaded file could not be decoded as an image.', self::CODE_INVALID_IMAGE, 422);
        }

        $targetImage = imagecreatetruecolor(self::OUTPUT_SIZE_PX, self::OUTPUT_SIZE_PX);
        if (!$targetImage instanceof \GdImage) {
            throw $exceptionFactory('Failed to allocate output image buffer.', self::CODE_PROCESSING_FAILED, 500);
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

        $lowerSubject = mb_strtolower($subjectLabel);

        if (!$resampled) {
            throw $exceptionFactory(sprintf('Failed to resize the %s.', $lowerSubject), self::CODE_PROCESSING_FAILED, 500);
        }

        ob_start();
        $encoded = imagewebp($targetImage, null, 85);
        $webpBytes = ob_get_clean();

        if (!$encoded || !is_string($webpBytes) || $webpBytes === '') {
            throw $exceptionFactory(sprintf('Failed to re-encode the %s.', $lowerSubject), self::CODE_PROCESSING_FAILED, 500);
        }

        $version = substr(hash('sha256', $webpBytes.random_bytes(8)), 0, 16);

        return new SquareImageResult($webpBytes, $version);
    }

    private function decodeImage(string $contents, string $mimeType): ?\GdImage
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

            $offset += 8 + $chunkSize + ($chunkSize % 2);
        }

        return false;
    }
}
