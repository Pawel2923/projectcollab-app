<?php

declare(strict_types=1);

namespace App\Util;

use DateTimeImmutable;
use DateTimeInterface;
use DateTimeZone;

final class UtcDateTime
{
    private static ?DateTimeZone $utc = null;

    public static function timezone(): DateTimeZone
    {
        return self::$utc ??= new DateTimeZone('UTC');
    }

    public static function now(): DateTimeImmutable
    {
        return new DateTimeImmutable('now', self::timezone());
    }

    public static function immutable(DateTimeInterface $value): DateTimeImmutable
    {
        return DateTimeImmutable::createFromInterface($value)->setTimezone(self::timezone());
    }

    public static function nullable(?DateTimeInterface $value): ?DateTimeImmutable
    {
        return $value === null ? null : self::immutable($value);
    }

    public static function fromTimestamp(int $timestamp): DateTimeImmutable
    {
        return (new DateTimeImmutable('@' . $timestamp))->setTimezone(self::timezone());
    }
}
