<?php

declare(strict_types=1);

namespace App\Service\Attachment;

final readonly class AttachmentScanResult
{
    public function __construct(
        public AttachmentScanStatus $status,
        public ?string $signature = null,
    ) {
    }

    public function isClean(): bool
    {
        return $this->status === AttachmentScanStatus::Clean;
    }

    public function isInfected(): bool
    {
        return $this->status === AttachmentScanStatus::Infected;
    }
}
