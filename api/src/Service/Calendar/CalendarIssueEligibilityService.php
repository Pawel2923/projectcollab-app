<?php

namespace App\Service\Calendar;

use App\Entity\Issue;
use App\Entity\User;
use App\Enum\CalendarSyncScopeEnum;
use App\Util\UrlManagerInterface;
use DateTimeZone;

final readonly class CalendarIssueEligibilityService
{
    public function __construct(
        private UrlManagerInterface $urlManager,
    ) {
    }

    public function isIssueEligibleForScope(Issue $issue, User $user, CalendarSyncScopeEnum $scope): bool
    {
        if ($issue->isArchived()) {
            return false;
        }

        $project = $issue->getProject();
        if ($project === null || $project->isArchived()) {
            return false;
        }

        if ($this->resolveDateRange($issue) === null) {
            return false;
        }

        if ($scope === CalendarSyncScopeEnum::ASSIGNED_TO_ME) {
            foreach ($issue->getAssignees() as $assignee) {
                if ($assignee->getId() === $user->getId()) {
                    return true;
                }
            }

            return false;
        }

        return true;
    }

    public function buildPayload(Issue $issue, User $user, string $provider): ?CalendarEventPayload
    {
        $issueId = $issue->getId();
        $project = $issue->getProject();
        $projectId = $project?->getId();
        $organizationId = $project?->getOrganization()?->getId();
        $userId = $user->getId();

        if ($issueId === null || $projectId === null || $organizationId === null || $userId === null) {
            return null;
        }

        $dateRange = $this->resolveDateRange($issue);
        if ($dateRange === null) {
            return null;
        }

        [$startDateYmd, $endDateExclusiveYmd] = $dateRange;

        $key = trim((string) $issue->getKey());
        $title = trim((string) $issue->getTitle());
        $summary = $key !== '' ? sprintf('%s - %s', $key, $title) : $title;
        $plainDescription = trim((string) ($issue->getDescription() ?? ''));
        $frontendBase = rtrim($this->urlManager->getFrontendUrl(), '/');
        $issueUrl = sprintf(
            '%s/organizations/%d/projects/%d/issues/%d',
            $frontendBase,
            $organizationId,
            $projectId,
            $issueId,
        );

        $transactionId = sprintf('pc-u%d-i%d-%s', $userId, $issueId, $provider);

        $hashInput = json_encode([
            'summary' => $summary,
            'description' => $plainDescription,
            'issueUrl' => $issueUrl,
            'start' => $startDateYmd,
            'end' => $endDateExclusiveYmd,
        ], JSON_THROW_ON_ERROR);

        return new CalendarEventPayload(
            issueId: $issueId,
            projectId: $projectId,
            summary: $summary,
            plainDescription: $plainDescription,
            issueUrl: $issueUrl,
            startDateYmd: $startDateYmd,
            endDateExclusiveYmd: $endDateExclusiveYmd,
            externalTransactionId: $transactionId,
            payloadHash: hash('sha256', $hashInput),
        );
    }

    /**
     * @return array{0: string, 1: string}|null [inclusiveStartYmd, exclusiveEndYmd]
     */
    private function resolveDateRange(Issue $issue): ?array
    {
        $utc = new DateTimeZone('UTC');
        $start = $issue->getStartDate()?->setTimezone($utc);
        $end = $issue->getEndDate()?->setTimezone($utc);

        if ($start === null && $end === null) {
            return null;
        }

        $effectiveStart = $start ?? $end;
        $effectiveEnd = $end ?? $start;

        $startYmd = $effectiveStart->format('Y-m-d');
        $endYmd = $effectiveEnd->format('Y-m-d');

        if ($endYmd < $startYmd) {
            return null;
        }

        $endExclusiveYmd = $effectiveEnd->setTime(0, 0)->modify('+1 day')->format('Y-m-d');

        return [$startYmd, $endExclusiveYmd];
    }
}
