<?php

namespace App\State\Calendar;

use App\DTO\Calendar\CalendarProviderSyncStatusDto;
use App\Entity\Project;
use App\Entity\ProjectCalendarSync;
use App\Entity\UserOAuth;
use App\Enum\CalendarSyncScopeEnum;
use App\Enum\CalendarSyncStatusEnum;
use App\Repository\IssueCalendarEventRepository;

final readonly class CalendarProviderStatusMapper
{
    public function __construct(
        private IssueCalendarEventRepository $issueCalendarEventRepository,
    ) {
    }

    public function map(
        string $provider,
        Project $project,
        ?UserOAuth $userOAuth,
        ?ProjectCalendarSync $syncConfig,
    ): CalendarProviderSyncStatusDto {
        $connected = $userOAuth instanceof UserOAuth;
        $needsReauth = $connected && $userOAuth->needsReauth();
        $syncedEventCount = $connected
            ? $this->issueCalendarEventRepository->countByUserOAuthAndProject($userOAuth, $project)
            : 0;

        $syncStatus = $syncConfig?->getSyncStatus() ?? CalendarSyncStatusEnum::IDLE;
        if ($needsReauth) {
            $syncStatus = CalendarSyncStatusEnum::REAUTH_REQUIRED;
        }

        return new CalendarProviderSyncStatusDto(
            provider: $provider,
            connected: $connected,
            providerEmail: $connected ? $userOAuth->getProviderEmail() : null,
            needsReauth: $needsReauth,
            autoSyncEnabled: $connected && ($syncConfig?->isAutoSyncEnabled() ?? false),
            scope: ($syncConfig?->getScope() ?? CalendarSyncScopeEnum::ALL_ISSUES)->value,
            syncStatus: $syncStatus->value,
            lastSyncedAt: $syncConfig?->getLastSyncedAt(),
            lastSyncedCount: $syncConfig?->getLastSyncedCount() ?? 0,
            lastErrorCode: $needsReauth ? 'reauth_required' : $syncConfig?->getLastErrorCode(),
            syncedEventCount: $syncedEventCount,
        );
    }
}
