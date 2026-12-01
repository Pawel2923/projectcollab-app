<?php

declare(strict_types=1);

namespace App\Doctrine\Type;

use App\Util\UtcDateTime;
use DateTimeImmutable;
use DateTimeInterface;
use Doctrine\DBAL\Platforms\AbstractPlatform;
use Doctrine\DBAL\Types\DateTimeImmutableType;
use Doctrine\DBAL\Types\Exception\InvalidFormat;
use Doctrine\DBAL\Types\Exception\InvalidType;
use Exception;

final class UtcDateTimeImmutableType extends DateTimeImmutableType
{
    public function convertToDatabaseValue(mixed $value, AbstractPlatform $platform): ?string
    {
        if ($value === null) {
            return null;
        }

        if ($value instanceof DateTimeInterface) {
            return UtcDateTime::immutable($value)->format($platform->getDateTimeFormatString());
        }

        throw InvalidType::new(
            $value,
            static::class,
            ['null', DateTimeInterface::class],
        );
    }

    public function convertToPHPValue(mixed $value, AbstractPlatform $platform): ?DateTimeImmutable
    {
        if ($value === null) {
            return null;
        }

        if ($value instanceof DateTimeInterface) {
            return UtcDateTime::immutable($value);
        }

        $utc = UtcDateTime::timezone();
        $dateTime = DateTimeImmutable::createFromFormat($platform->getDateTimeFormatString(), (string) $value, $utc);

        if ($dateTime !== false) {
            return $dateTime;
        }

        try {
            return (new DateTimeImmutable((string) $value, $utc))->setTimezone($utc);
        } catch (Exception $e) {
            throw InvalidFormat::new(
                $value,
                static::class,
                $platform->getDateTimeFormatString(),
                $e,
            );
        }
    }
}
