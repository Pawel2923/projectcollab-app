<?php

namespace App\Service;

use App\Entity\Project;
use App\Service\Locale\LocaleResolver;
use App\Util\UtcDateTime;
use Dompdf\Dompdf;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Contracts\Translation\TranslatorInterface;

class ReportExportService
{
    private const string TRANSLATION_DOMAIN = 'reports';

    public function __construct(
        private readonly TranslatorInterface $translator,
        private readonly LocaleResolver $localeResolver = new LocaleResolver(),
    ) {
    }

    public function generatePdf(
        string $filePath,
        Project $project,
        string $type,
        array $data,
        ?\DateTimeInterface $dateFrom = null,
        ?\DateTimeInterface $dateTo = null,
        ?string $locale = null,
    ): void {
        $resolvedLocale = $this->localeResolver->resolve($locale);
        $dompdf = new Dompdf();

        $typeLabel = $this->translateReportType($type, $resolvedLocale);
        $reportLabel = $this->trans('reports.meta.report', $resolvedLocale);
        $projectLabel = $this->trans('reports.meta.project', $resolvedLocale);
        $generatedAtLabel = $this->trans('reports.meta.generated_at', $resolvedLocale);
        $dateRangeLabel = $this->trans('reports.meta.date_range', $resolvedLocale);
        $noDataLabel = $this->trans('reports.meta.no_data', $resolvedLocale);

        $html = '
        <html>
        <head>
            <meta http-equiv="Content-Type" content="text/html; charset=utf-8"/>
            <style>
                body { font-family: "DejaVu Sans", sans-serif; font-size: 12px; }
                table { width: 100%; border-collapse: collapse; margin-top: 20px; }
                th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                th { background-color: #f2f2f2; }
                h1 { color: #333; }
            </style>
        </head>
        <body>';
        $html .= '<h1>'.$this->escapeHtml($reportLabel).': '.$this->escapeHtml($typeLabel).'</h1>';
        $html .= '<p><strong>'.$this->escapeHtml($projectLabel).':</strong> '.$this->escapeHtml((string) $project->getName()).'</p>';
        $html .= '<p><strong>'.$this->escapeHtml($generatedAtLabel).':</strong> '.UtcDateTime::now()->format('Y-m-d H:i:s').' UTC</p>';
        if ($dateFrom !== null && $dateTo !== null) {
            $formattedFrom = UtcDateTime::immutable($dateFrom)->format('Y-m-d H:i').' UTC';
            $formattedTo = UtcDateTime::immutable($dateTo)->format('Y-m-d H:i').' UTC';
            $html .= '<p><strong>'.$this->escapeHtml($dateRangeLabel).':</strong> '.$this->escapeHtml("{$formattedFrom} - {$formattedTo}").'</p>';
        }
        $html .= '<hr>';

        if (empty($data)) {
            $html .= '<p>'.$this->escapeHtml($noDataLabel).'</p>';
        } else {
            if ($type === 'activity') {
                $html .= '<table>
                    <thead>
                        <tr>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.key', $resolvedLocale)).'</th>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.title', $resolvedLocale)).'</th>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.status', $resolvedLocale)).'</th>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.updated_at', $resolvedLocale)).'</th>
                        </tr>
                    </thead>
                    <tbody>';
                foreach ($data as $issue) {
                    $html .= '<tr>
                        <td>'.$this->escapeHtml((string) $issue->getKey()).'</td>
                        <td>'.$this->escapeHtml((string) $issue->getTitle()).'</td>
                        <td>'.$this->escapeHtml($issue->getStatus() ? (string) $issue->getStatus()->getValue() : '-').'</td>
                        <td>'.($issue->getUpdatedAt() ? $issue->getUpdatedAt()->format('Y-m-d H:i') : '-').'</td>
                    </tr>';
                }
                $html .= '</tbody></table>';
            } elseif ($type === 'progress') {
                $html .= '<table>
                    <thead>
                        <tr>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.sprint', $resolvedLocale)).'</th>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.goal', $resolvedLocale)).'</th>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.status', $resolvedLocale)).'</th>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.end_date', $resolvedLocale)).'</th>
                        </tr>
                    </thead>
                    <tbody>';
                foreach ($data as $sprint) {
                    $html .= '<tr>
                        <td>'.$this->escapeHtml((string) $sprint->getName()).'</td>
                        <td>'.$this->escapeHtml($sprint->getGoal() ?: '-').'</td>
                        <td>'.$this->escapeHtml($sprint->getStatus() ? (string) $sprint->getStatus()->value : '-').'</td>
                        <td>'.($sprint->getEndDate() ? $sprint->getEndDate()->format('Y-m-d') : '-').'</td>
                    </tr>';
                }
                $html .= '</tbody></table>';
            } elseif ($type === 'time') {
                $html .= '<table>
                    <thead>
                        <tr>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.key', $resolvedLocale)).'</th>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.title', $resolvedLocale)).'</th>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.estimated_min', $resolvedLocale)).'</th>
                            <th>'.$this->escapeHtml($this->trans('reports.columns.logged_min', $resolvedLocale)).'</th>
                        </tr>
                    </thead>
                    <tbody>';
                $totalLogged = 0;
                foreach ($data as $issue) {
                    $html .= '<tr>
                        <td>'.$this->escapeHtml((string) $issue->getKey()).'</td>
                        <td>'.$this->escapeHtml((string) $issue->getTitle()).'</td>
                        <td>'.($issue->getEstimated() ?: 0).'</td>
                        <td>'.($issue->getLoggedTime() ?: 0).'</td>
                    </tr>';
                    $totalLogged += ($issue->getLoggedTime() ?: 0);
                }
                $html .= '</tbody></table>';
                $totalLabel = $this->trans('reports.summary.total_logged_time', $resolvedLocale);
                $unitMin = $this->trans('reports.summary.unit_min', $resolvedLocale);
                $unitHours = $this->trans('reports.summary.unit_hours', $resolvedLocale);
                $html .= '<p style="margin-top: 20px; font-weight: bold;">'
                    .$this->escapeHtml($totalLabel).': '
                    .$totalLogged.' '.$this->escapeHtml($unitMin)
                    .' ('.round($totalLogged / 60, 1).' '.$this->escapeHtml($unitHours).')</p>';
            }
        }

        $html .= '</body></html>';

        $dompdf->loadHtml($html);
        $dompdf->setPaper('A4');
        $dompdf->render();

        if (file_put_contents($filePath, $dompdf->output()) === false) {
            throw new \RuntimeException(sprintf('Failed to write PDF report file "%s".', $filePath));
        }
    }

    public function generateCsv(
        string $filePath,
        Project $project,
        string $type,
        array $data,
        ?string $locale = null,
    ): void {
        $resolvedLocale = $this->localeResolver->resolve($locale);
        $fp = fopen($filePath, 'w');
        if ($fp === false) {
            throw new \RuntimeException(sprintf('Failed to open CSV report file "%s" for writing.', $filePath));
        }

        fputs($fp, "\xEF\xBB\xBF");

        if ($type === 'activity') {
            fputcsv($fp, [
                $this->trans('reports.columns.key', $resolvedLocale),
                $this->trans('reports.columns.title', $resolvedLocale),
                $this->trans('reports.columns.status', $resolvedLocale),
                $this->trans('reports.columns.updated_at', $resolvedLocale),
            ], escape: '');
            foreach ($data as $issue) {
                fputcsv($fp, [
                    $this->sanitizeSpreadsheetCell((string) $issue->getKey()),
                    $this->sanitizeSpreadsheetCell((string) $issue->getTitle()),
                    $issue->getStatus() ? $this->sanitizeSpreadsheetCell((string) $issue->getStatus()->getValue()) : '-',
                    $issue->getUpdatedAt() ? $issue->getUpdatedAt()->format('Y-m-d H:i') : '-',
                ], escape: '');
            }
        } elseif ($type === 'progress') {
            fputcsv($fp, [
                $this->trans('reports.columns.sprint', $resolvedLocale),
                $this->trans('reports.columns.goal', $resolvedLocale),
                $this->trans('reports.columns.status', $resolvedLocale),
                $this->trans('reports.columns.end_date', $resolvedLocale),
            ], escape: '');
            foreach ($data as $sprint) {
                $goal = $sprint->getGoal();
                fputcsv($fp, [
                    $this->sanitizeSpreadsheetCell((string) $sprint->getName()),
                    $goal !== null && $goal !== '' ? $this->sanitizeSpreadsheetCell($goal) : '-',
                    $sprint->getStatus() ? $this->sanitizeSpreadsheetCell((string) $sprint->getStatus()->value) : '-',
                    $sprint->getEndDate() ? $sprint->getEndDate()->format('Y-m-d') : '-',
                ], escape: '');
            }
        } elseif ($type === 'time') {
            fputcsv($fp, [
                $this->trans('reports.columns.key', $resolvedLocale),
                $this->trans('reports.columns.title', $resolvedLocale),
                $this->trans('reports.columns.estimated_min', $resolvedLocale),
                $this->trans('reports.columns.logged_min', $resolvedLocale),
            ], escape: '');
            $totalLogged = 0;
            foreach ($data as $issue) {
                fputcsv($fp, [
                    $this->sanitizeSpreadsheetCell((string) $issue->getKey()),
                    $this->sanitizeSpreadsheetCell((string) $issue->getTitle()),
                    $issue->getEstimated() ?: 0,
                    $issue->getLoggedTime() ?: 0,
                ], escape: '');
                $totalLogged += ($issue->getLoggedTime() ?: 0);
            }
            fputcsv($fp, [], escape: '');
            fputcsv($fp, [$this->trans('reports.summary.total_logged_time', $resolvedLocale), $totalLogged], escape: '');
        }

        if (fclose($fp) === false) {
            throw new \RuntimeException(sprintf('Failed to close CSV report file "%s".', $filePath));
        }
    }

    public function generateXlsx(
        string $filePath,
        Project $project,
        string $type,
        array $data,
        ?string $locale = null,
    ): void {
        $resolvedLocale = $this->localeResolver->resolve($locale);
        $spreadsheet = new Spreadsheet();
        $sheet = $spreadsheet->getActiveSheet();

        if ($type === 'activity') {
            $sheet->setCellValue('A1', $this->trans('reports.columns.key', $resolvedLocale));
            $sheet->setCellValue('B1', $this->trans('reports.columns.title', $resolvedLocale));
            $sheet->setCellValue('C1', $this->trans('reports.columns.status', $resolvedLocale));
            $sheet->setCellValue('D1', $this->trans('reports.columns.updated_at', $resolvedLocale));

            $row = 2;
            foreach ($data as $issue) {
                $sheet->setCellValueExplicit('A'.$row, $this->sanitizeSpreadsheetCell((string) $issue->getKey()), DataType::TYPE_STRING);
                $sheet->setCellValueExplicit('B'.$row, $this->sanitizeSpreadsheetCell((string) $issue->getTitle()), DataType::TYPE_STRING);
                $sheet->setCellValueExplicit('C'.$row, $issue->getStatus() ? $this->sanitizeSpreadsheetCell((string) $issue->getStatus()->getValue()) : '-', DataType::TYPE_STRING);
                $sheet->setCellValueExplicit('D'.$row, $issue->getUpdatedAt() ? $issue->getUpdatedAt()->format('Y-m-d H:i') : '-', DataType::TYPE_STRING);
                ++$row;
            }
        } elseif ($type === 'progress') {
            $sheet->setCellValue('A1', $this->trans('reports.columns.sprint', $resolvedLocale));
            $sheet->setCellValue('B1', $this->trans('reports.columns.goal', $resolvedLocale));
            $sheet->setCellValue('C1', $this->trans('reports.columns.status', $resolvedLocale));
            $sheet->setCellValue('D1', $this->trans('reports.columns.end_date', $resolvedLocale));

            $row = 2;
            foreach ($data as $sprint) {
                $goal = $sprint->getGoal();
                $sheet->setCellValueExplicit('A'.$row, $this->sanitizeSpreadsheetCell((string) $sprint->getName()), DataType::TYPE_STRING);
                $sheet->setCellValueExplicit('B'.$row, $goal !== null && $goal !== '' ? $this->sanitizeSpreadsheetCell($goal) : '-', DataType::TYPE_STRING);
                $sheet->setCellValueExplicit('C'.$row, $sprint->getStatus() ? $this->sanitizeSpreadsheetCell((string) $sprint->getStatus()->value) : '-', DataType::TYPE_STRING);
                $sheet->setCellValueExplicit('D'.$row, $sprint->getEndDate() ? $sprint->getEndDate()->format('Y-m-d') : '-', DataType::TYPE_STRING);
                ++$row;
            }
        } elseif ($type === 'time') {
            $sheet->setCellValue('A1', $this->trans('reports.columns.key', $resolvedLocale));
            $sheet->setCellValue('B1', $this->trans('reports.columns.title', $resolvedLocale));
            $sheet->setCellValue('C1', $this->trans('reports.columns.estimated_min', $resolvedLocale));
            $sheet->setCellValue('D1', $this->trans('reports.columns.logged_min', $resolvedLocale));

            $row = 2;
            $totalLogged = 0;
            foreach ($data as $issue) {
                $sheet->setCellValueExplicit('A'.$row, $this->sanitizeSpreadsheetCell((string) $issue->getKey()), DataType::TYPE_STRING);
                $sheet->setCellValueExplicit('B'.$row, $this->sanitizeSpreadsheetCell((string) $issue->getTitle()), DataType::TYPE_STRING);
                $sheet->setCellValue('C'.$row, $issue->getEstimated() ?: 0);
                $sheet->setCellValue('D'.$row, $issue->getLoggedTime() ?: 0);
                $totalLogged += ($issue->getLoggedTime() ?: 0);
                ++$row;
            }
            ++$row;
            $sheet->setCellValue('C'.$row, $this->trans('reports.summary.total_logged_time', $resolvedLocale));
            $sheet->setCellValue('D'.$row, $totalLogged);
        }

        foreach (range('A', 'D') as $columnID) {
            $sheet->getColumnDimension($columnID)->setAutoSize(true);
        }

        $writer = new Xlsx($spreadsheet);
        $writer->save($filePath);
    }

    private function translateReportType(string $type, string $locale): string
    {
        return match ($type) {
            'activity' => $this->trans('reports.types.activity', $locale),
            'progress' => $this->trans('reports.types.progress', $locale),
            'time' => $this->trans('reports.types.time', $locale),
            default => ucfirst($type),
        };
    }

    private function trans(string $key, string $locale): string
    {
        return $this->translator->trans($key, [], self::TRANSLATION_DOMAIN, $locale);
    }

    private function escapeHtml(string $value): string
    {
        return htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    /**
     * Neutralizes spreadsheet formula injection (CSV/XLSX) for cells starting with
     * =, +, -, @, tab, or carriage return (including after leading whitespace).
     */
    private function sanitizeSpreadsheetCell(string $value): string
    {
        if ($value === '') {
            return $value;
        }

        $firstChar = $value[0];
        if (in_array($firstChar, ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'" . $value;
        }

        $trimmedLeft = ltrim($value, " \n");
        if ($trimmedLeft !== '' && in_array($trimmedLeft[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'" . $value;
        }

        return $value;
    }
}
