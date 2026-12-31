<?php

declare(strict_types=1);

namespace App\Message;

final readonly class ScanAttachmentMessage
{
    public function __construct(
        private int $attachmentId,
    ) {
    }

    public function getAttachmentId(): int
    {
        return $this->attachmentId;
    }
}
