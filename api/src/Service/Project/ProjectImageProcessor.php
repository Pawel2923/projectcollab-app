<?php

declare(strict_types=1);

namespace App\Service\Project;

use App\Exception\InvalidProjectImageException;
use App\Service\Image\SquareImageProcessor;
use App\Service\Image\SquareImageResult;
use Symfony\Component\HttpFoundation\File\UploadedFile;

final readonly class ProjectImageProcessor
{
    public const int MAX_FILE_SIZE_BYTES = SquareImageProcessor::MAX_FILE_SIZE_BYTES;
    public const int MAX_DIMENSION_PX = SquareImageProcessor::MAX_DIMENSION_PX;
    public const int OUTPUT_SIZE_PX = SquareImageProcessor::OUTPUT_SIZE_PX;
    public const string OUTPUT_MIME_TYPE = SquareImageProcessor::OUTPUT_MIME_TYPE;
    public const string OUTPUT_EXTENSION = SquareImageProcessor::OUTPUT_EXTENSION;

    /** @var list<string> */
    public const array ALLOWED_MIME_TYPES = SquareImageProcessor::ALLOWED_MIME_TYPES;

    public function __construct(
        private SquareImageProcessor $squareImageProcessor = new SquareImageProcessor(),
    ) {
    }

    public function processUploadedFile(UploadedFile $uploadedFile): SquareImageResult
    {
        return $this->squareImageProcessor->processUploadedFile(
            $uploadedFile,
            'Project image',
            static fn (string $message, string $errorCode, int $statusCode): InvalidProjectImageException => new InvalidProjectImageException($message, $errorCode, $statusCode),
        );
    }

    public function processBytes(string $contents): SquareImageResult
    {
        return $this->squareImageProcessor->processBytes(
            $contents,
            'Project image',
            static fn (string $message, string $errorCode, int $statusCode): InvalidProjectImageException => new InvalidProjectImageException($message, $errorCode, $statusCode),
        );
    }
}
