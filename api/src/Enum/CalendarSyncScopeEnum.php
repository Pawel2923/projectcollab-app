<?php

namespace App\Enum;

enum CalendarSyncScopeEnum: string
{
    case ALL_ISSUES = 'all_issues';
    case ASSIGNED_TO_ME = 'assigned_to_me';
}
