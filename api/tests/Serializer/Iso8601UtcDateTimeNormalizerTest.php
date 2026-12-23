<?php

declare(strict_types=1);

namespace App\Tests\Serializer;

use App\Serializer\Iso8601UtcDateTimeNormalizer;
use DateTimeImmutable;
use DateTimeInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Serializer\Exception\NotNormalizableValueException;

final class Iso8601UtcDateTimeNormalizerTest extends TestCase
{
    private Iso8601UtcDateTimeNormalizer $normalizer;

    protected function setUp(): void
    {
        $this->normalizer = new Iso8601UtcDateTimeNormalizer();
    }

    public function testNormalizeAlwaysFormatsAsStrictUtcIsoWithTrailingZ(): void
    {
        $withOffset = new DateTimeImmutable('2026-11-30T14:00:00+01:00');

        $normalized = $this->normalizer->normalize($withOffset);

        self::assertSame('2026-11-30T13:00:00Z', $normalized);
    }

    public function testDenormalizeConvertsPositiveAndNegativeOffsetsToUtcImmutable(): void
    {
        $fromPlusOne = $this->normalizer->denormalize('2026-11-30T14:00:00+01:00', DateTimeInterface::class);
        $fromMinusFive = $this->normalizer->denormalize('2026-11-30T08:00:00-05:00', DateTimeImmutable::class);
        $fromJsMillis = $this->normalizer->denormalize('2026-11-30T13:00:00.000Z', DateTimeImmutable::class);

        foreach ([$fromPlusOne, $fromMinusFive, $fromJsMillis] as $parsed) {
            self::assertInstanceOf(DateTimeImmutable::class, $parsed);
            self::assertSame('UTC', $parsed->getTimezone()->getName());
            self::assertSame('2026-11-30T13:00:00Z', $parsed->format('Y-m-d\TH:i:s\Z'));
        }
    }

    public function testDenormalizeAllowsDateOnlyOnlyWhenExplicitlyEnabledInContext(): void
    {
        $parsed = $this->normalizer->denormalize(
            '2026-11-30',
            DateTimeImmutable::class,
            null,
            [Iso8601UtcDateTimeNormalizer::ALLOW_DATE_ONLY_KEY => true],
        );

        self::assertInstanceOf(DateTimeImmutable::class, $parsed);
        self::assertSame('2026-11-30T00:00:00Z', $parsed->format('Y-m-d\TH:i:s\Z'));

        $this->expectException(NotNormalizableValueException::class);
        $this->normalizer->denormalize('2026-11-30', DateTimeImmutable::class);
    }

    #[DataProvider('invalidDatetimeProvider')]
    public function testDenormalizeRejectsRelativeMalformedAndInvalidCalendarDates(mixed $invalidInput): void
    {
        $this->expectException(NotNormalizableValueException::class);
        $this->normalizer->denormalize($invalidInput, DateTimeImmutable::class);
    }

    /**
     * @return iterable<string, array{0: mixed}>
     */
    public static function invalidDatetimeProvider(): iterable
    {
        yield 'relative tomorrow' => ['tomorrow'];
        yield 'relative modifier' => ['+1 day'];
        yield 'space separator' => ['2026-11-30 14:00:00'];
        yield 'invalid calendar date' => ['2026-02-30T14:00:00Z'];
        yield 'invalid hour' => ['2026-11-30T25:00:00Z'];
        yield 'empty string' => [''];
        yield 'integer' => [1796043600];
    }
}
