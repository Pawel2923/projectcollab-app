<?php

declare(strict_types=1);

namespace App\Service\Locale;

final readonly class LocaleResolver
{
    public const string BASE_LOCALE = 'pl';

    /**
     * @var list<string>
     */
    public const array SUPPORTED_LOCALES = ['pl', 'en'];

    #[\NoDiscard]
    public function resolve(?string $locale): string
    {
        if ($locale === null) {
            return self::BASE_LOCALE;
        }

        $normalized = $locale |> trim(...) |> strtolower(...);
        if ($normalized === '') {
            return self::BASE_LOCALE;
        }

        if (in_array($normalized, self::SUPPORTED_LOCALES, true)) {
            return $normalized;
        }

        $baseLanguage = array_first(preg_split('/[-_]/', $normalized) ?: []) ?? '';
        if (in_array($baseLanguage, self::SUPPORTED_LOCALES, true)) {
            return $baseLanguage;
        }

        return self::BASE_LOCALE;
    }
}
