<?php

declare(strict_types=1);

namespace App\Tests\Service;

use App\Entity\Project;
use App\Service\Locale\LocaleResolver;
use App\Service\ReportExportService;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Translation\Loader\YamlFileLoader;
use Symfony\Component\Translation\Translator;

final class ReportExportServiceTest extends TestCase
{
    private string $tempDir;
    private ReportExportService $service;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . '/report-export-test-' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);

        $translator = new Translator('pl');
        $translator->addLoader('yaml', new YamlFileLoader());
        $translator->addResource('yaml', dirname(__DIR__, 2) . '/translations/reports.en.yaml', 'en', 'reports');
        $translator->addResource('yaml', dirname(__DIR__, 2) . '/translations/reports.pl.yaml', 'pl', 'reports');

        $this->service = new ReportExportService($translator, new LocaleResolver());
    }

    protected function tearDown(): void
    {
        foreach (glob($this->tempDir . '/*') ?: [] as $file) {
            if (is_file($file)) {
                unlink($file);
            }
        }
        if (is_dir($this->tempDir)) {
            rmdir($this->tempDir);
        }
    }

    public function testGenerateCsvTranslatesHeadersInEnglish(): void
    {
        $project = new Project();
        $project->setName('Apollo');
        $filePath = $this->tempDir . '/activity_en.csv';

        $this->service->generateCsv($filePath, $project, 'activity', [], 'en');

        $content = (string) file_get_contents($filePath);
        self::assertStringContainsString('Key,Title,Status,"Updated at"', $content);
    }

    public function testGenerateCsvTranslatesHeadersInPolishByDefault(): void
    {
        $project = new Project();
        $project->setName('Apollo');
        $filePath = $this->tempDir . '/time_pl.csv';

        $this->service->generateCsv($filePath, $project, 'time', [], null);

        $content = (string) file_get_contents($filePath);
        self::assertStringContainsString('Klucz', $content);
        self::assertStringContainsString('Całkowity czas zalogowany', $content);
    }

    public function testGeneratePdfProducesValidPdfInEnglish(): void
    {
        $project = new Project();
        $project->setName('Apollo <One>');
        $filePath = $this->tempDir . '/progress_en.pdf';

        $this->service->generatePdf($filePath, $project, 'progress', [], null, null, 'en');

        self::assertFileExists($filePath);
        $content = (string) file_get_contents($filePath);
        self::assertStringStartsWith('%PDF-', $content);
    }
}
