<?php

declare(strict_types=1);

namespace App\Service\Organization;

use App\Exception\InvalidOrganizationImageException;
use App\Service\Image\SquareImageProcessor;
use Symfony\Component\HttpFoundation\File\UploadedFile;

final readonly class OrganizationImageProcessor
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

    public function processUploadedFile(UploadedFile $uploadedFile): OrganizationImageResult
    {
        $result = $this->squareImageProcessor->processUploadedFile(
            $uploadedFile,
            'Organization image',
            static fn (string $message, string $errorCode, int $statusCode): InvalidOrganizationImageException => new InvalidOrganizationImageException($message, $errorCode, $statusCode),
        );

        return new OrganizationImageResult($result->webpBytes, $result->version);
    }

    public function processBytes(string $contents): OrganizationImageResult
    {
        $result = $this->squareImageProcessor->processBytes(
            $contents,
            'Organization image',
            static fn (string $message, string $errorCode, int $statusCode): InvalidOrganizationImageException => new InvalidOrganizationImageException($message, $errorCode, $statusCode),
        );

        return new OrganizationImageResult($result->webpBytes, $result->version);
    }
}
