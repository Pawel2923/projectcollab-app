<?php

declare(strict_types=1);

namespace App\Service\Attachment;

enum AttachmentScanStatus: string
{
    case Clean = 'clean';
    case Infected = 'infected';
}
