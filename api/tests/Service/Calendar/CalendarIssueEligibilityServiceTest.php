<?php

namespace App\Tests\Service\Calendar;

use App\Entity\Issue;
use App\Entity\Organization;
use App\Entity\Project;
use App\Entity\User;
use App\Enum\CalendarSyncScopeEnum;
use App\Service\Calendar\CalendarIssueEligibilityService;
use App\Util\UrlManagerInterface;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;
use ReflectionProperty;

final class CalendarIssueEligibilityServiceTest extends TestCase
{
    private function createService(): CalendarIssueEligibilityService
    {
        $urlManager = $this->createStub(UrlManagerInterface::class);
        $urlManager->method('getFrontendUrl')->willReturn('https://localhost/spa');

        return new CalendarIssueEligibilityService($urlManager);
    }

    private function setId(object $entity, int $id): void
    {
        $prop = new ReflectionProperty($entity, 'id');
        $prop->setValue($entity, $id);
    }

    private function createIssue(
        ?DateTimeImmutable $startDate,
        ?DateTimeImmutable $endDate,
        bool $isArchived = false,
        ?User $assignee = null,
    ): Issue {
        $org = new Organization();
        $this->setId($org, 3);
        $project = (new Project())->setOrganization($org);
        $this->setId($project, 7);

        $issue = (new Issue())
            ->setKey('WEB-42')
            ->setTitle('Ship calendar sync')
            ->setDescription('Sync details')
            ->setStartDate($startDate)
            ->setEndDate($endDate)
            ->setIsArchived($isArchived)
            ->setProject($project);
        $this->setId($issue, 42);

        if ($assignee !== null) {
            $issue->addAssignee($assignee);
        }

        return $issue;
    }

    public function testUndatedAndArchivedIssuesAreIneligible(): void
    {
        $service = $this->createService();
        $user = (new User())->setEmail('u@example.com');
        $this->setId($user, 5);

        $undated = $this->createIssue(null, null);
        $archived = $this->createIssue(new DateTimeImmutable('2026-12-10'), new DateTimeImmutable('2026-12-12'), isArchived: true);
        $inverted = $this->createIssue(new DateTimeImmutable('2026-12-15'), new DateTimeImmutable('2026-12-10'));

        self::assertFalse($service->isIssueEligibleForScope($undated, $user, CalendarSyncScopeEnum::ALL_ISSUES));
        self::assertFalse($service->isIssueEligibleForScope($archived, $user, CalendarSyncScopeEnum::ALL_ISSUES));
        self::assertFalse($service->isIssueEligibleForScope($inverted, $user, CalendarSyncScopeEnum::ALL_ISSUES));
    }

    public function testAssignedToMeScopeFiltersByAssignee(): void
    {
        $service = $this->createService();
        $alice = (new User())->setEmail('alice@example.com');
        $this->setId($alice, 1);
        $bob = (new User())->setEmail('bob@example.com');
        $this->setId($bob, 2);

        $issue = $this->createIssue(new DateTimeImmutable('2026-12-10'), new DateTimeImmutable('2026-12-12'), assignee: $alice);

        self::assertTrue($service->isIssueEligibleForScope($issue, $alice, CalendarSyncScopeEnum::ASSIGNED_TO_ME));
        self::assertFalse($service->isIssueEligibleForScope($issue, $bob, CalendarSyncScopeEnum::ASSIGNED_TO_ME));
        self::assertTrue($service->isIssueEligibleForScope($issue, $bob, CalendarSyncScopeEnum::ALL_ISSUES));
    }

    public function testBuildPayloadSupportsSingleDateFallbackAndExclusiveAllDayEndDate(): void
    {
        $service = $this->createService();
        $user = (new User())->setEmail('alice@example.com');
        $this->setId($user, 9);

        $startOnly = $this->createIssue(new DateTimeImmutable('2026-12-20T10:00:00Z'), null);
        $payload = $service->buildPayload($startOnly, $user, 'google');

        self::assertNotNull($payload);
        self::assertSame('2026-12-20', $payload->startDateYmd);
        self::assertSame('2026-12-21', $payload->endDateExclusiveYmd);
        self::assertSame('WEB-42 - Ship calendar sync', $payload->summary);
        self::assertSame('https://localhost/spa/organizations/3/projects/7/issues/42', $payload->issueUrl);
        self::assertSame('pc-u9-i42-google', $payload->externalTransactionId);
        self::assertSame(64, strlen($payload->payloadHash));
    }
}
