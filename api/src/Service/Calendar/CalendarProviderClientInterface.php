<?php

namespace App\Service\Calendar;

use App\Entity\IssueCalendarEvent;
use App\Entity\UserOAuth;

interface CalendarProviderClientInterface
{
    public function getProviderKey(): string;

    /**
     * Upserts a list of calendar operations for a single UserOAuth in provider-safe chunks.
     *
     * @param list<CalendarSyncOperation> $operations
     */
    public function upsertEvents(
        UserOAuth $userOAuth,
        string $accessToken,
        array $operations,
        bool $recreateMissing,
    ): CalendarBatchResult;

    /**
     * Deletes a list of remote events for a single UserOAuth in provider-safe chunks.
     *
     * @param list<IssueCalendarEvent> $events
     *
     * @return list<int> IDs of IssueCalendarEvent rows successfully deleted (or already absent remotely)
     */
    public function deleteEvents(
        UserOAuth $userOAuth,
        string $accessToken,
        array $events,
    ): array;
}
