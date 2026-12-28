<?php

namespace App\Service\Calendar;

final readonly class CalendarBatchResult
{
    /**
     * @param list<CalendarUpsertSuccess> $succeeded
     * @param list<int>                   $removedMissingIssueIds Issue IDs whose remote event was deleted/cancelled during auto-sync
     * @param list<int>                   $failedIssueIds
     */
    public function __construct(
        public array $succeeded = [],
        public array $removedMissingIssueIds = [],
        public array $failedIssueIds = [],
        public bool $hasTransientFailures = false,
    ) {
    }
}
