<?php

namespace App\Service\Locale;

final readonly class EmailLocaleResolver
{
    public const string BASE_LOCALE = LocaleResolver::BASE_LOCALE;

    /**
     * @var list<string>
     */
    public const array SUPPORTED_LOCALES = LocaleResolver::SUPPORTED_LOCALES;

    public function __construct(
        private LocaleResolver $localeResolver = new LocaleResolver(),
    ) {
    }

    public function resolve(?string $locale): string
    {
        return $this->localeResolver->resolve($locale);
    }
}
