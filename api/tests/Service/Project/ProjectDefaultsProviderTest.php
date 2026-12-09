<?php

declare(strict_types=1);

namespace App\Tests\Service\Project;

use App\Service\Locale\LocaleResolver;
use App\Service\Project\ProjectDefaultsProvider;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Translation\Loader\YamlFileLoader;
use Symfony\Component\Translation\Translator;

final class ProjectDefaultsProviderTest extends TestCase
{
    private ProjectDefaultsProvider $provider;

    protected function setUp(): void
    {
        $translator = new Translator('pl');
        $translator->addLoader('yaml', new YamlFileLoader());
        $translator->addResource('yaml', dirname(__DIR__, 3) . '/translations/project_defaults.pl.yaml', 'pl', 'project_defaults');
        $translator->addResource('yaml', dirname(__DIR__, 3) . '/translations/project_defaults.en.yaml', 'en', 'project_defaults');
        $translator->setFallbackLocales(['pl', 'en']);

        $this->provider = new ProjectDefaultsProvider($translator, new LocaleResolver());
    }

    public function testReturnsEnglishDefaultsWhenEnglishLocaleIsRequested(): void
    {
        self::assertSame(['To Do', 'In Progress', 'Done'], $this->provider->getDefaultIssueStatuses('en'));
        self::assertSame(['Task', 'Subtask', 'Bug'], $this->provider->getDefaultIssueTypes('en-US'));
        self::assertSame(
            ['Implemented', 'Abandoned', 'Duplicate', "Won't Fix", 'Cannot Reproduce'],
            $this->provider->getDefaultResolutions('en')
        );
    }

    public function testFallsBackToBasePolishLocaleWhenOmittedOrUnsupported(): void
    {
        foreach ([null, '', '   ', 'de', 'fr-FR', 'pl'] as $locale) {
            self::assertSame(['Do zrobienia', 'W trakcie', 'Gotowe'], $this->provider->getDefaultIssueStatuses($locale));
            self::assertSame(['Zadanie', 'Podzadanie', 'Błąd'], $this->provider->getDefaultIssueTypes($locale));
            self::assertSame(
                ['Wdrożone', 'Porzucone', 'Duplikat', 'Nie będzie naprawione', 'Nie można odtworzyć'],
                $this->provider->getDefaultResolutions($locale)
            );
        }
    }
}
