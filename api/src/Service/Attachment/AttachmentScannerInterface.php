<?php

declare(strict_types=1);

namespace App\Service\Attachment;

interface AttachmentScannerInterface
{
    /**
     * @throws AttachmentScannerException When the scanner cannot complete scanning the file
     */
    public function scanFile(string $absolutePath): AttachmentScanResult;
}
