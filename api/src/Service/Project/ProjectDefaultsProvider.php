<?php

declare(strict_types=1);

namespace App\Service\Project;

use App\Service\Locale\LocaleResolver;
use Symfony\Contracts\Translation\TranslatorInterface;

final readonly class ProjectDefaultsProvider
{
    private const string TRANSLATION_DOMAIN = 'project_defaults';

    private const array STATUS_KEYS = [
        'project_defaults.statuses.todo',
        'project_defaults.statuses.in_progress',
        'project_defaults.statuses.done',
    ];

    private const array TYPE_KEYS = [
        'project_defaults.types.task',
        'project_defaults.types.subtask',
        'project_defaults.types.bug',
    ];

    private const array RESOLUTION_KEYS = [
        'project_defaults.resolutions.implemented',
        'project_defaults.resolutions.abandoned',
        'project_defaults.resolutions.duplicate',
        'project_defaults.resolutions.wont_fix',
        'project_defaults.resolutions.cannot_reproduce',
    ];

    public function __construct(
        private TranslatorInterface $translator,
        private LocaleResolver $localeResolver,
    ) {
    }

    /**
     * @return list<string>
     */
    public function getDefaultIssueStatuses(?string $locale): array
    {
        return $this->translateKeys(self::STATUS_KEYS, $locale);
    }

    /**
     * @return list<string>
     */
    public function getDefaultIssueTypes(?string $locale): array
    {
        return $this->translateKeys(self::TYPE_KEYS, $locale);
    }

    /**
     * @return list<string>
     */
    public function getDefaultResolutions(?string $locale): array
    {
        return $this->translateKeys(self::RESOLUTION_KEYS, $locale);
    }

    /**
     * @param list<string> $keys
     *
     * @return list<string>
     */
    private function translateKeys(array $keys, ?string $locale): array
    {
        $resolvedLocale = $this->localeResolver->resolve($locale);

        return array_map(
            fn (string $key): string => $this->translator->trans($key, [], self::TRANSLATION_DOMAIN, $resolvedLocale),
            $keys
        );
    }
}
