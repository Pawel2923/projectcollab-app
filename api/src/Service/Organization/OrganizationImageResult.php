<?php

declare(strict_types=1);

namespace App\Service\Organization;

final readonly class OrganizationImageResult
{
    public function __construct(
        public string $webpBytes,
        public string $version,
    ) {
    }
}
