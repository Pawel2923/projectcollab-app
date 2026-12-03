<?php

declare(strict_types=1);

namespace App\Tests\Entity;

use App\DTO\Auth\UserOAuthProviders;
use App\DTO\CalendarSyncRequest;
use App\DTO\OrganizationInvitation\OrganizationInvitationPreviewOutput;
use App\DTO\ReportGenerateInput;
use App\Entity\Comment;
use App\Entity\Issue;
use App\Entity\IssueCalendarEvent;
use App\Entity\Message;
use App\Entity\OrganizationInvitation;
use App\Entity\Report;
use App\Entity\ResetPasswordRequest;
use App\Entity\Sprint;
use App\Entity\User;
use App\Entity\UserOAuth;
use DateTime;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;

final class EntityUtcDateTimeImmutabilityTest extends TestCase
{
    public function testIssueNormalizesMutableAndOffsetDatesToUtcImmutable(): void
    {
        $issue = new Issue();
        $issue->setStartDate(new DateTime('2026-11-30T14:00:00+01:00'));
        $issue->setEndDate(new DateTimeImmutable('2026-12-01T08:00:00-05:00'));
        $issue->setUpdatedAt(new DateTime('2026-11-30T16:30:00+02:00'));

        self::assertInstanceOf(DateTimeImmutable::class, $issue->getStartDate());
        self::assertSame('2026-11-30T13:00:00Z', $issue->getStartDate()->format('Y-m-d\TH:i:s\Z'));
        self::assertSame('UTC', $issue->getStartDate()->getTimezone()->getName());

        self::assertInstanceOf(DateTimeImmutable::class, $issue->getEndDate());
        self::assertSame('2026-12-01T13:00:00Z', $issue->getEndDate()->format('Y-m-d\TH:i:s\Z'));

        self::assertInstanceOf(DateTimeImmutable::class, $issue->getUpdatedAt());
        self::assertSame('2026-11-30T14:30:00Z', $issue->getUpdatedAt()->format('Y-m-d\TH:i:s\Z'));
    }

    public function testSprintNormalizesDatesToUtcImmutable(): void
    {
        $sprint = new Sprint();
        $sprint->setStartDate(new DateTime('2026-11-30T14:00:00+01:00'));
        $sprint->setEndDate(new DateTime('2026-12-14T14:00:00+01:00'));
        $sprint->setUpdatedAt(new DateTimeImmutable('2026-11-30T10:00:00-03:00'));

        self::assertSame('2026-11-30T13:00:00Z', $sprint->getStartDate()?->format('Y-m-d\TH:i:s\Z'));
        self::assertSame('2026-12-14T13:00:00Z', $sprint->getEndDate()?->format('Y-m-d\TH:i:s\Z'));
        self::assertSame('2026-11-30T13:00:00Z', $sprint->getUpdatedAt()?->format('Y-m-d\TH:i:s\Z'));
    }

    public function testCommentUserOAuthMessageReportAndCalendarEventNormalizeToUtcImmutable(): void
    {
        $offsetInput = new DateTime('2026-11-30T14:00:00+01:00');

        $comment = new Comment();
        $comment->setUpdatedAt($offsetInput);
        self::assertSame('2026-11-30T13:00:00Z', $comment->getUpdatedAt()?->format('Y-m-d\TH:i:s\Z'));

        $userOAuth = new UserOAuth();
        $userOAuth->setExpiresAt($offsetInput);
        $userOAuth->setLastSyncedAt($offsetInput);
        self::assertSame('2026-11-30T13:00:00Z', $userOAuth->getExpiresAt()?->format('Y-m-d\TH:i:s\Z'));
        self::assertSame('2026-11-30T13:00:00Z', $userOAuth->getLastSyncedAt()?->format('Y-m-d\TH:i:s\Z'));

        $message = new Message();
        $message->setCreatedAt($offsetInput);
        $message->setUpdatedAt($offsetInput);
        self::assertSame('2026-11-30T13:00:00Z', $message->getCreatedAt()?->format('Y-m-d\TH:i:s\Z'));
        self::assertSame('2026-11-30T13:00:00Z', $message->getUpdatedAt()?->format('Y-m-d\TH:i:s\Z'));

        $report = new Report();
        self::assertSame('UTC', $report->getCreatedAt()?->getTimezone()->getName());
        $report->setCreatedAt($offsetInput);
        self::assertSame('2026-11-30T13:00:00Z', $report->getCreatedAt()?->format('Y-m-d\TH:i:s\Z'));

        $calendarEvent = new IssueCalendarEvent();
        $calendarEvent->setLastSyncedAt($offsetInput);
        self::assertSame('2026-11-30T13:00:00Z', $calendarEvent->getLastSyncedAt()?->format('Y-m-d\TH:i:s\Z'));

        $resetRequest = new ResetPasswordRequest(new User(), $offsetInput, 'selector', 'hashed');
        self::assertInstanceOf(DateTimeImmutable::class, $resetRequest->getExpiresAt());
        self::assertSame('2026-11-30T13:00:00Z', $resetRequest->getExpiresAt()->format('Y-m-d\TH:i:s\Z'));
    }

    public function testDtosAcceptDateTimeInterfaceAndNormalizeToUtcImmutable(): void
    {
        $offsetInput = new DateTime('2026-11-30T14:00:00+01:00');

        $reportInput = new ReportGenerateInput();
        $reportInput->setDateFrom($offsetInput);
        $reportInput->setDateTo(new DateTimeImmutable('2026-12-01T14:00:00+01:00'));
        self::assertSame('2026-11-30T13:00:00Z', $reportInput->getDateFrom()?->format('Y-m-d\TH:i:s\Z'));
        self::assertSame('2026-12-01T13:00:00Z', $reportInput->getDateTo()?->format('Y-m-d\TH:i:s\Z'));

        $oauthProviders = new UserOAuthProviders();
        $oauthProviders->setLastSyncedAt($offsetInput);
        self::assertSame('2026-11-30T13:00:00Z', $oauthProviders->getLastSyncedAt()?->format('Y-m-d\TH:i:s\Z'));

        $syncRequest = new CalendarSyncRequest();
        $syncRequest->setLastSyncedAt($offsetInput);
        self::assertSame('2026-11-30T13:00:00Z', $syncRequest->getLastSyncedAt()?->format('Y-m-d\TH:i:s\Z'));

        $invitation = new OrganizationInvitation();
        $invitation->setCreatedAt($offsetInput);
        $invitation->setExpiresAt(new DateTimeImmutable('2026-12-07T14:00:00+01:00'));
        self::assertInstanceOf(DateTimeImmutable::class, $invitation->getCreatedAt());
        self::assertSame('UTC', $invitation->getCreatedAt()->getTimezone()->getName());
        self::assertSame('2026-11-30T13:00:00Z', $invitation->getCreatedAt()->format('Y-m-d\TH:i:s\Z'));
        self::assertInstanceOf(DateTimeImmutable::class, $invitation->getExpiresAt());
        self::assertSame('UTC', $invitation->getExpiresAt()->getTimezone()->getName());
        self::assertSame('2026-12-07T13:00:00Z', $invitation->getExpiresAt()->format('Y-m-d\TH:i:s\Z'));

        $previewOutput = new OrganizationInvitationPreviewOutput(
            code: 'K7M4P9Q2R8W3',
            organizationId: 1,
            organizationName: 'Acme',
            status: OrganizationInvitation::STATUS_VALID,
            alreadyMember: false,
            isBlocked: false,
            expiresAt: $offsetInput,
        );
        self::assertInstanceOf(DateTimeImmutable::class, $previewOutput->expiresAt);
        self::assertSame('UTC', $previewOutput->expiresAt->getTimezone()->getName());
        self::assertSame('2026-11-30T13:00:00Z', $previewOutput->expiresAt->format('Y-m-d\TH:i:s\Z'));
    }
}
