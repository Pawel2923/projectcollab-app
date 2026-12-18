<?php

declare(strict_types=1);

namespace App\Exception;

use RuntimeException;

final class InvalidOrganizationImageException extends RuntimeException
{
    public const string CODE_EMPTY_FILE = 'IMAGE_EMPTY_FILE';
    public const string CODE_FILE_TOO_LARGE = 'IMAGE_FILE_TOO_LARGE';
    public const string CODE_UNSUPPORTED_TYPE = 'IMAGE_UNSUPPORTED_TYPE';
    public const string CODE_INVALID_IMAGE = 'IMAGE_INVALID';
    public const string CODE_DIMENSIONS_TOO_LARGE = 'IMAGE_DIMENSIONS_TOO_LARGE';
    public const string CODE_INVALID_ASPECT_RATIO = 'IMAGE_INVALID_ASPECT_RATIO';
    public const string CODE_ANIMATED_NOT_SUPPORTED = 'IMAGE_ANIMATED_NOT_SUPPORTED';
    public const string CODE_PROCESSING_FAILED = 'IMAGE_PROCESSING_FAILED';

    public function __construct(
        string $message,
        public readonly string $errorCode,
        public readonly int $statusCode = 422,
    ) {
        parent::__construct($message);
    }
}
