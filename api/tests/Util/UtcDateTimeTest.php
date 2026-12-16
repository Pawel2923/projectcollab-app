<?php

declare(strict_types=1);

namespace App\Tests\Util;

use App\Util\UtcDateTime;
use DateTime;
use DateTimeImmutable;
use DateTimeZone;
use PHPUnit\Framework\TestCase;

final class UtcDateTimeTest extends TestCase
{
    public function testNowReturnsUtcDateTimeImmutable(): void
    {
        $now = UtcDateTime::now();

        self::assertInstanceOf(DateTimeImmutable::class, $now);
        self::assertSame('UTC', $now->getTimezone()->getName());
    }

    public function testImmutableConvertsMutableDateTimeWithPositiveOffsetToUtc(): void
    {
        $mutable = new DateTime('2026-11-30T14:00:00+01:00');
        $utc = UtcDateTime::immutable($mutable);

        self::assertInstanceOf(DateTimeImmutable::class, $utc);
        self::assertSame('UTC', $utc->getTimezone()->getName());
        self::assertSame('2026-11-30T13:00:00Z', $utc->format('Y-m-d\TH:i:s\Z'));
    }

    public function testImmutableConvertsNegativeAndHalfHourOffsetsToUtc(): void
    {
        $newYork = new DateTimeImmutable('2026-11-30T08:00:00-05:00');
        $india = new DateTimeImmutable('2026-11-30T18:30:00+05:30');

        self::assertSame('2026-11-30T13:00:00Z', UtcDateTime::immutable($newYork)->format('Y-m-d\TH:i:s\Z'));
        self::assertSame('2026-11-30T13:00:00Z', UtcDateTime::immutable($india)->format('Y-m-d\TH:i:s\Z'));
    }

    public function testNullableReturnsNullForNullInput(): void
    {
        self::assertNull(UtcDateTime::nullable(null));
    }

    public function testFromTimestampReturnsUtcInstant(): void
    {
        $instant = UtcDateTime::fromTimestamp(1796043600); // 2026-11-30T13:00:00Z

        self::assertSame('UTC', $instant->getTimezone()->getName());
        self::assertSame('2026-11-30T13:00:00Z', $instant->format('Y-m-d\TH:i:s\Z'));
    }

    public function testOriginalMutableInstanceIsNotMutated(): void
    {
        $original = new DateTime('2026-11-30 14:00:00', new DateTimeZone('Europe/Warsaw'));
        $utc = UtcDateTime::immutable($original);

        self::assertSame('Europe/Warsaw', $original->getTimezone()->getName());
        self::assertSame('UTC', $utc->getTimezone()->getName());
        self::assertSame('2026-11-30T13:00:00Z', $utc->format('Y-m-d\TH:i:s\Z'));
    }
}
