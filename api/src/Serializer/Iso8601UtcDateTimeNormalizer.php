<?php

declare(strict_types=1);

namespace App\Serializer;

use App\Util\UtcDateTime;
use DateTime;
use DateTimeImmutable;
use DateTimeInterface;
use Symfony\Component\Serializer\Exception\NotNormalizableValueException;
use Symfony\Component\Serializer\Normalizer\DateTimeNormalizer;
use Symfony\Component\Serializer\Normalizer\DenormalizerInterface;
use Symfony\Component\Serializer\Normalizer\NormalizerInterface;

final readonly class Iso8601UtcDateTimeNormalizer implements NormalizerInterface, DenormalizerInterface
{
    public const string UTC_FORMAT = 'Y-m-d\TH:i:s\Z';
    public const string ALLOW_DATE_ONLY_KEY = 'allow_date_only';

    private const string ISO_DATETIME_PATTERN = '/^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})T(?<hour>\d{2}):(?<minute>\d{2})(?::(?<second>\d{2})(?:\.\d{1,9})?)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?$/';
    private const string ISO_DATE_ONLY_PATTERN = '/^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})$/';

    public function __construct(
        private DateTimeNormalizer $inner = new DateTimeNormalizer(),
    ) {
    }

    public function normalize(mixed $data, ?string $format = null, array $context = []): int|float|string
    {
        $context[DateTimeNormalizer::FORMAT_KEY] ??= self::UTC_FORMAT;
        $context[DateTimeNormalizer::TIMEZONE_KEY] = 'UTC';

        return $this->inner->normalize($data, $format, $context);
    }

    public function supportsNormalization(mixed $data, ?string $format = null, array $context = []): bool
    {
        return $this->inner->supportsNormalization($data, $format, $context);
    }

    public function denormalize(mixed $data, string $type, ?string $format = null, array $context = []): DateTimeInterface
    {
        if (!\is_string($data) || '' === trim($data)) {
            throw NotNormalizableValueException::createForUnexpectedDataType(
                'Expected an ISO-8601 datetime string (for example "2026-11-30T14:00:00Z" or "2026-11-30T15:00:00+01:00").',
                $data,
                ['string'],
                $context['deserialization_path'] ?? null,
                true,
            );
        }

        $trimmed = trim($data);
        $allowDateOnly = (bool) ($context[self::ALLOW_DATE_ONLY_KEY] ?? false);

        if (!$this->isValidIsoString($trimmed, $allowDateOnly)) {
            throw NotNormalizableValueException::createForUnexpectedDataType(
                \sprintf(
                    'Invalid ISO-8601 datetime "%s". Expected format like "2026-11-30T14:00:00Z" or "2026-11-30T15:00:00+01:00".',
                    $trimmed,
                ),
                $data,
                ['string'],
                $context['deserialization_path'] ?? null,
                true,
            );
        }

        try {
            $parsed = (new DateTimeImmutable($trimmed, UtcDateTime::timezone()))
                ->setTimezone(UtcDateTime::timezone());
        } catch (\Throwable $e) {
            throw NotNormalizableValueException::createForUnexpectedDataType(
                \sprintf('Invalid ISO-8601 datetime "%s".', $trimmed),
                $data,
                ['string'],
                $context['deserialization_path'] ?? null,
                true,
                $e->getCode(),
                $e,
            );
        }

        if ($type === DateTime::class) {
            return DateTime::createFromImmutable($parsed);
        }

        return $parsed;
    }

    public function supportsDenormalization(mixed $data, string $type, ?string $format = null, array $context = []): bool
    {
        return $this->inner->supportsDenormalization($data, $type, $format, $context);
    }

    public function getSupportedTypes(?string $format): array
    {
        return [
            DateTimeInterface::class => true,
            DateTimeImmutable::class => true,
            DateTime::class => true,
        ];
    }

    private function isValidIsoString(string $value, bool $allowDateOnly): bool
    {
        if (preg_match(self::ISO_DATETIME_PATTERN, $value, $matches) === 1) {
            $year = (int) $matches['year'];
            $month = (int) $matches['month'];
            $day = (int) $matches['day'];
            $hour = (int) $matches['hour'];
            $minute = (int) $matches['minute'];
            $second = isset($matches['second']) && $matches['second'] !== '' ? (int) $matches['second'] : 0;

            return checkdate($month, $day, $year)
                && $hour >= 0 && $hour <= 23
                && $minute >= 0 && $minute <= 59
                && $second >= 0 && $second <= 59;
        }

        if ($allowDateOnly && preg_match(self::ISO_DATE_ONLY_PATTERN, $value, $matches) === 1) {
            return checkdate((int) $matches['month'], (int) $matches['day'], (int) $matches['year']);
        }

        return false;
    }
}
