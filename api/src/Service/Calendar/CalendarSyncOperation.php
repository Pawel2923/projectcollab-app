<?php

namespace App\Service\Calendar;

use App\Entity\Issue;
use App\Entity\IssueCalendarEvent;

final readonly class CalendarSyncOperation
{
    public function __construct(
        public Issue $issue,
        public CalendarEventPayload $payload,
        public ?IssueCalendarEvent $existingEvent = null,
    ) {
    }
}
