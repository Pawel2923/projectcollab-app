<?php

namespace App\Enum;

enum CalendarSyncStatusEnum: string
{
    case IDLE = 'idle';
    case SYNCING = 'syncing';
    case SYNCED = 'synced';
    case ERROR = 'error';
    case REAUTH_REQUIRED = 'reauth_required';
}
