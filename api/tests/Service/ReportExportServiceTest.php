<?php

declare(strict_types=1);

namespace App\Tests\Service;

use App\Entity\Issue;
use App\Entity\IssueStatus;
use App\Entity\Project;
use App\Service\Locale\LocaleResolver;
use App\Service\ReportExportService;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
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

    public function testGenerateCsvNeutralizesFormulaInjectionPrefixes(): void
    {
        $project = new Project();
        $project->setName('Apollo');

        $status = (new IssueStatus())->setValue('@SUM(1+1)');
        $issue1 = (new Issue())->setKey('=CMD|calc')->setTitle('+2+3')->setStatus($status);
        $issue2 = (new Issue())->setKey('-1+1')->setTitle("\t=HYPERLINK(\"http://evil\")");
        $issue3 = (new Issue())->setKey("\r=1+1")->setTitle('Normal Title');

        $filePath = $this->tempDir . '/activity_formula.csv';
        $this->service->generateCsv($filePath, $project, 'activity', [$issue1, $issue2, $issue3], 'en');

        $content = (string) file_get_contents($filePath);
        self::assertStringContainsString("'=CMD|calc", $content);
        self::assertStringContainsString("'+2+3", $content);
        self::assertStringContainsString("'@SUM(1+1)", $content);
        self::assertStringContainsString("'-1+1", $content);
        self::assertStringContainsString("'\t=HYPERLINK", $content);
        self::assertStringContainsString("'\r=1+1", $content);
        self::assertStringContainsString('Normal Title', $content);
    }

    public function testGenerateXlsxNeutralizesFormulaInjectionPrefixesAndUsesStringDataType(): void
    {
        $project = new Project();
        $project->setName('Apollo');

        $issue = (new Issue())->setKey('=1+1')->setTitle('+cmd|calc')->setStatus((new IssueStatus())->setValue('-2+2'));

        $filePath = $this->tempDir . '/activity_formula.xlsx';
        $this->service->generateXlsx($filePath, $project, 'activity', [$issue], 'en');

        $spreadsheet = IOFactory::load($filePath);
        $sheet = $spreadsheet->getActiveSheet();

        self::assertSame("'=1+1", $sheet->getCell('A2')->getValue());
        self::assertSame(DataType::TYPE_STRING, $sheet->getCell('A2')->getDataType());
        self::assertSame("'+cmd|calc", $sheet->getCell('B2')->getValue());
        self::assertSame(DataType::TYPE_STRING, $sheet->getCell('B2')->getDataType());
        self::assertSame("'-2+2", $sheet->getCell('C2')->getValue());
        self::assertSame(DataType::TYPE_STRING, $sheet->getCell('C2')->getDataType());
    }
}
