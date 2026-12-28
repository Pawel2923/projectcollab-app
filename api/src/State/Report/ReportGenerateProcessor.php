<?php

namespace App\State\Report;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\DTO\ReportGenerateInput;
use App\Entity\Project;
use App\Entity\Report;
use App\Entity\User;
use App\Repository\IssueRepository;
use App\Repository\ProjectRepository;
use App\Repository\SprintRepository;
use App\Security\Voter\ProjectVoter;
use App\Service\Locale\LocaleResolver;
use App\Service\Report\ReportStorage;
use App\Service\ReportExportService;
use App\Util\UtcDateTime;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

readonly class ReportGenerateProcessor implements ProcessorInterface
{
    public const int MAX_EXPORT_ROWS = 5000;

    public function __construct(
        private EntityManagerInterface $entityManager,
        private ProjectRepository $projectRepository,
        private IssueRepository $issueRepository,
        private SprintRepository $sprintRepository,
        private ReportExportService $reportExportService,
        private ReportStorage $reportStorage,
        private Security $security,
        private LocaleResolver $localeResolver = new LocaleResolver(),
        #[Autowire(service: 'limiter.report_generate_user')]
        private ?RateLimiterFactoryInterface $reportGenerateUserLimiter = null,
    ) {
    }

    /**
     * @param ReportGenerateInput $data
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Report
    {
        if (!$data instanceof ReportGenerateInput) {
            throw new BadRequestHttpException('Invalid data type');
        }

        $projectId = $data->projectId;
        $type = $data->type ?? 'activity';
        $format = $data->format ?? 'pdf';
        $dateFrom = $data->getDateFrom();
        $dateTo = $data->getDateTo();

        if (!$projectId) {
            throw new BadRequestHttpException('Project ID is required');
        }

        if (!in_array($type, ReportGenerateInput::ALLOWED_TYPES, true)) {
            throw new UnprocessableEntityHttpException('Unsupported report type.');
        }

        if (!in_array($format, ReportGenerateInput::ALLOWED_FORMATS, true)) {
            throw new UnprocessableEntityHttpException('Unsupported report format.');
        }

        $project = $this->projectRepository->find($projectId);
        if (!$project instanceof Project) {
            throw new NotFoundHttpException('Project not found');
        }

        if ($project->isArchived() && !$this->security->isGranted('ROLE_ADMIN')) {
            throw new NotFoundHttpException('Project not found');
        }

        if (!$this->security->isGranted(ProjectVoter::EDIT, $project)) {
            throw new AccessDeniedException('You do not have permission to generate reports for this project.');
        }

        $user = $this->security->getUser();
        if ($this->reportGenerateUserLimiter !== null && $user instanceof User && $user->getId() !== null) {
            $limit = $this->reportGenerateUserLimiter->create('report_generate_user:' . $user->getId())->consume(1);
            if (!$limit->isAccepted()) {
                $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many report generation requests. Please wait before trying again.');
            }
        }

        $requestedLocale = $data->locale ?? ($user instanceof User ? $user->getLocale() : null);
        $resolvedLocale = $this->localeResolver->resolve($requestedLocale);

        $filename = sprintf(
            '%s_%s_%s.%s',
            $type,
            $project->getId(),
            UtcDateTime::now()->format('YmdHis'),
            $format
        );
        $filePath = $this->reportStorage->prepareFilePath($filename);

        $reportData = $this->getReportData($project, $type, $dateFrom, $dateTo);

        if ($format === 'pdf') {
            $this->reportExportService->generatePdf($filePath, $project, $type, $reportData, $dateFrom, $dateTo, $resolvedLocale);
        } elseif ($format === 'csv') {
            $this->reportExportService->generateCsv($filePath, $project, $type, $reportData, $resolvedLocale);
        } elseif ($format === 'xlsx') {
            $this->reportExportService->generateXlsx($filePath, $project, $type, $reportData, $resolvedLocale);
        }

        $report = new Report();
        $report->setName($filename);
        $report->setType($type);
        $report->setFormat($format);
        $report->setLocale($resolvedLocale);
        $report->setProject($project);
        $report->setFileUrl($filename);

        $this->entityManager->persist($report);
        $this->entityManager->flush();

        return $report;
    }

    private function getReportData(Project $project, string $type, ?\DateTimeImmutable $dateFrom, ?\DateTimeImmutable $dateTo): array
    {
        $data = [];

        switch ($type) {
            case 'activity':
                $qb = $this->issueRepository->createQueryBuilder('i')
                    ->where('i.project = :project')
                    ->andWhere('i.isArchived = false')
                    ->setParameter('project', $project)
                    ->orderBy('i.updatedAt', 'DESC')
                    ->setMaxResults(50);

                if ($dateFrom !== null) {
                    $qb->andWhere('i.updatedAt >= :dateFrom')
                        ->setParameter('dateFrom', UtcDateTime::immutable($dateFrom), Types::DATETIME_IMMUTABLE);
                }
                if ($dateTo !== null) {
                    $effectiveDateTo = UtcDateTime::immutable($dateTo);
                    if ($effectiveDateTo->format('H:i:s') === '00:00:00') {
                        $effectiveDateTo = $effectiveDateTo->setTime(23, 59, 59);
                    }
                    $qb->andWhere('i.updatedAt <= :dateTo')
                        ->setParameter('dateTo', $effectiveDateTo, Types::DATETIME_IMMUTABLE);
                }

                $data = $qb->getQuery()->getResult();
                break;

            case 'progress':
                $data = $this->sprintRepository->findBy(
                    ['project' => $project, 'isArchived' => false],
                    ['startDate' => 'DESC'],
                    self::MAX_EXPORT_ROWS,
                );
                break;

            case 'time':
                $qb = $this->issueRepository->createQueryBuilder('i')
                    ->where('i.project = :project')
                    ->andWhere('i.isArchived = false')
                    ->andWhere('i.loggedTime > 0')
                    ->setParameter('project', $project)
                    ->orderBy('i.updatedAt', 'DESC')
                    ->setMaxResults(self::MAX_EXPORT_ROWS);

                $data = $qb->getQuery()->getResult();
                break;
        }

        return $data;
    }
}
