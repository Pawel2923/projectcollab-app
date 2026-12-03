<?php

namespace App\Tests\Entity;

use App\Entity\Organization;
use App\Entity\OrganizationInvitation;
use DateTime;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;

final class OrganizationInvitationTest extends TestCase
{
    public function testInvitationInvariantsForExpirationMaxUsesRevocationAndArchivedOrg(): void
    {
        $now = new DateTimeImmutable('2026-11-28T12:00:00Z');
        $organization = (new Organization())->setName('Acme');

        $invitation = (new OrganizationInvitation())
            ->setOrganization($organization)
            ->setCode('K7M4P9Q2R8W3')
            ->setCreatedAt($now);

        $this->assertTrue($invitation->isUsable($now));
        $this->assertSame(OrganizationInvitation::STATUS_VALID, $invitation->resolveStatus($now));

        // Max uses reached
        $invitation->setMaxUses(2)->setUsesCount(1);
        $this->assertTrue($invitation->isUsable($now));
        $invitation->incrementUsesCount();
        $this->assertFalse($invitation->isUsable($now));
        $this->assertSame(OrganizationInvitation::STATUS_MAX_USES_REACHED, $invitation->resolveStatus($now));

        // Expired takes precedence when expired
        $invitation->setMaxUses(null)->setExpiresAt($now->modify('-1 minute'));
        $this->assertFalse($invitation->isUsable($now));
        $this->assertSame(OrganizationInvitation::STATUS_EXPIRED, $invitation->resolveStatus($now));

        // Revoked takes highest precedence
        $invitation->revoke();
        $this->assertFalse($invitation->isUsable($now));
        $this->assertSame(OrganizationInvitation::STATUS_REVOKED, $invitation->resolveStatus($now));

        // Archived organization makes otherwise valid invitation unusable
        $validInviteOnArchivedOrg = (new OrganizationInvitation())
            ->setOrganization((new Organization())->setName('Archived')->setIsArchived(true))
            ->setCode('W9R8Q2P9M4K7');
        $this->assertFalse($validInviteOnArchivedOrg->isUsable($now));
    }

    public function testInvitationNormalizesTimestampsAndComparesAcrossTimezonesInUtc(): void
    {
        $invitation = (new OrganizationInvitation())
            ->setOrganization((new Organization())->setName('Acme'))
            ->setCode('K7M4P9Q2R8W3')
            ->setExpiresAt(new DateTime('2026-11-28T14:00:00+02:00'));

        $invitation->initializeCreatedAt();

        self::assertInstanceOf(DateTimeImmutable::class, $invitation->getCreatedAt());
        self::assertSame('UTC', $invitation->getCreatedAt()->getTimezone()->getName());
        self::assertSame('2026-11-28T12:00:00Z', $invitation->getExpiresAt()?->format('Y-m-d\TH:i:s\Z'));
        self::assertSame('UTC', $invitation->getExpiresAt()?->getTimezone()->getName());

        // 06:59:59-05:00 == 11:59:59Z (still valid)
        self::assertFalse($invitation->isExpired(new DateTimeImmutable('2026-11-28T06:59:59-05:00')));
        self::assertSame(
            OrganizationInvitation::STATUS_VALID,
            $invitation->resolveStatus(new DateTimeImmutable('2026-11-28T06:59:59-05:00')),
        );

        // 07:00:00-05:00 == 12:00:00Z (expired)
        self::assertTrue($invitation->isExpired(new DateTimeImmutable('2026-11-28T07:00:00-05:00')));
        self::assertSame(
            OrganizationInvitation::STATUS_EXPIRED,
            $invitation->resolveStatus(new DateTimeImmutable('2026-11-28T07:00:00-05:00')),
        );
    }
}
