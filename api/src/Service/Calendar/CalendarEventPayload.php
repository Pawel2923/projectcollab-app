<?php

namespace App\Service\Calendar;

final readonly class CalendarEventPayload
{
    public function __construct(
        public int $issueId,
        public int $projectId,
        public string $summary,
        public string $plainDescription,
        public string $issueUrl,
        public string $startDateYmd,
        public string $endDateExclusiveYmd,
        public string $externalTransactionId,
        public string $payloadHash,
    ) {
    }
}
