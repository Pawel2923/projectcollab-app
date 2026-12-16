<?php

namespace App\Service\Calendar;

final readonly class CalendarUpsertSuccess
{
    public function __construct(
        public int $issueId,
        public string $externalEventId,
        public ?string $externalHtmlLink,
        public string $payloadHash,
        public string $externalTransactionId,
    ) {
    }
}
