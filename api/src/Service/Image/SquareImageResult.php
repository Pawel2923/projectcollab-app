<?php

declare(strict_types=1);

namespace App\Service\Image;

final readonly class SquareImageResult
{
    public function __construct(
        public string $webpBytes,
        public string $version,
    ) {
    }
}
