<?php

namespace App\DTO;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Post;
use ApiPlatform\OpenApi\Model\Operation;
use App\Entity\Report;
use App\Serializer\Iso8601UtcDateTimeNormalizer;
use App\State\Report\ReportGenerateProcessor;
use App\Util\UtcDateTime;
use DateTimeImmutable;
use DateTimeInterface;
use Symfony\Component\Serializer\Attribute\Context;
use Symfony\Component\Validator\Constraints as Assert;

#[ApiResource(
    operations: [
        new Post(
            uriTemplate: '/reports/generate',
            status: 201,
            output: Report::class,
            processor: ReportGenerateProcessor::class,
            normalizationContext: ['groups' => ['report:read']],
            openapi: new Operation(
                summary: 'Generate Report',
                description: 'Generate a project report in specified format (PDF, CSV, or XLSX).'
            )
        )
    ]
)]
class ReportGenerateInput
{
    public const array ALLOWED_TYPES = ['activity', 'progress', 'time'];
    public const array ALLOWED_FORMATS = ['pdf', 'csv', 'xlsx'];

    #[Assert\NotNull(message: 'Project ID is required')]
    public ?int $projectId = null;

    #[Assert\Choice(choices: self::ALLOWED_TYPES, message: 'Unsupported report type.')]
    public string $type = 'activity';

    #[Assert\Choice(choices: self::ALLOWED_FORMATS, message: 'Unsupported report format.')]
    public string $format = 'pdf';

    public ?string $locale = null;

    #[Context(denormalizationContext: [Iso8601UtcDateTimeNormalizer::ALLOW_DATE_ONLY_KEY => true])]
    private ?DateTimeImmutable $dateFrom = null;

    #[Context(denormalizationContext: [Iso8601UtcDateTimeNormalizer::ALLOW_DATE_ONLY_KEY => true])]
    #[Assert\When(
        expression: 'this.getDateFrom() !== null and this.getDateTo() !== null',
        constraints: [
            new Assert\GreaterThanOrEqual(propertyPath: 'dateFrom', message: 'End date must be on or after start date'),
        ],
    )]
    private ?DateTimeImmutable $dateTo = null;

    public function getDateFrom(): ?DateTimeImmutable
    {
        return $this->dateFrom;
    }

    public function setDateFrom(?DateTimeInterface $dateFrom): static
    {
        $this->dateFrom = UtcDateTime::nullable($dateFrom);

        return $this;
    }

    public function getDateTo(): ?DateTimeImmutable
    {
        return $this->dateTo;
    }

    public function setDateTo(?DateTimeInterface $dateTo): static
    {
        $this->dateTo = UtcDateTime::nullable($dateTo);

        return $this;
    }
}
