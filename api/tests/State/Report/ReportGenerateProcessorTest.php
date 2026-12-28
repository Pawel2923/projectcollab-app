<?php

namespace App\Tests\State\Report;

use ApiPlatform\Metadata\Post;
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
use App\State\Report\ReportGenerateProcessor;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Query;
use Doctrine\ORM\QueryBuilder;
use PHPUnit\Framework\TestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\RateLimiter\LimiterInterface;
use Symfony\Component\RateLimiter\RateLimit;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

class ReportGenerateProcessorTest extends TestCase
{
    private function createStorageMock(): ReportStorage
    {
        return new ReportStorage(sys_get_temp_dir() . '/report-processor-test');
    }

    public function testProcessThrowsBadRequestWhenDataInvalid(): void
    {
        $processor = new ReportGenerateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $this->createStub(ProjectRepository::class),
            $this->createStub(IssueRepository::class),
            $this->createStub(SprintRepository::class),
            $this->createStub(ReportExportService::class),
            $this->createStorageMock(),
            $this->createStub(Security::class),
            new LocaleResolver(),
        );

        $this->expectException(BadRequestHttpException::class);
        $processor->process(new \stdClass(), new Post());
    }

    public function testProcessThrowsBadRequestWhenProjectIdMissing(): void
    {
        $processor = new ReportGenerateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $this->createStub(ProjectRepository::class),
            $this->createStub(IssueRepository::class),
            $this->createStub(SprintRepository::class),
            $this->createStub(ReportExportService::class),
            $this->createStorageMock(),
            $this->createStub(Security::class),
            new LocaleResolver(),
        );

        $input = new ReportGenerateInput();
        $input->projectId = null;

        $this->expectException(BadRequestHttpException::class);
        $processor->process($input, new Post());
    }

    public function testProcessThrowsNotFoundWhenProjectDoesNotExist(): void
    {
        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturnMap([[999, null]]);

        $processor = new ReportGenerateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $projectRepo,
            $this->createStub(IssueRepository::class),
            $this->createStub(SprintRepository::class),
            $this->createStub(ReportExportService::class),
            $this->createStorageMock(),
            $this->createStub(Security::class),
            new LocaleResolver(),
        );

        $input = new ReportGenerateInput();
        $input->projectId = 999;

        $this->expectException(NotFoundHttpException::class);
        $processor->process($input, new Post());
    }

    public function testProcessThrowsAccessDeniedWhenUserLacksProjectEdit(): void
    {
        $project = new Project();
        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturnMap([[123, $project]]);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(false);

        $processor = new ReportGenerateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $projectRepo,
            $this->createStub(IssueRepository::class),
            $this->createStub(SprintRepository::class),
            $this->createStub(ReportExportService::class),
            $this->createStorageMock(),
            $security,
            new LocaleResolver(),
        );

        $input = new ReportGenerateInput();
        $input->projectId = 123;

        $this->expectException(AccessDeniedException::class);
        $processor->process($input, new Post());
    }

    public function testProcessGeneratesAndReturnsLocalizedReport(): void
    {
        $project = new Project();
        $reflection = new \ReflectionClass(Project::class);
        $property = $reflection->getProperty('id');
        $property->setValue($project, 123);

        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturnMap([[123, $project]]);

        $sprintRepo = $this->createStub(SprintRepository::class);
        $sprintRepo->method('findBy')->willReturn([]);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects($this->once())->method('persist');
        $em->expects($this->once())->method('flush');

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturnCallback(
            fn (mixed $attr, mixed $subject = null): bool => $attr === ProjectVoter::EDIT && $subject === $project
        );

        $exportService = $this->createMock(ReportExportService::class);
        $exportService->expects($this->once())
            ->method('generatePdf')
            ->with(
                self::isString(),
                $project,
                'progress',
                [],
                null,
                null,
                'en',
            );

        $processor = new ReportGenerateProcessor(
            $em,
            $projectRepo,
            $this->createStub(IssueRepository::class),
            $sprintRepo,
            $exportService,
            $this->createStorageMock(),
            $security,
            new LocaleResolver(),
        );

        $input = new ReportGenerateInput();
        $input->projectId = 123;
        $input->type = 'progress';
        $input->format = 'pdf';
        $input->locale = 'en';

        $report = $processor->process($input, new Post());

        $this->assertInstanceOf(Report::class, $report);
        $this->assertEquals('progress', $report->getType());
        $this->assertEquals('pdf', $report->getFormat());
        $this->assertEquals('en', $report->getLocale());
        $this->assertEquals($project, $report->getProject());
        $this->assertSame($report->getName(), $report->getFileUrl());
    }

    public function testProcessActivityReportNormalizesOffsetDateRangeAndExpandsDateOnlyEndBound(): void
    {
        $project = new Project();
        $reflection = new \ReflectionClass(Project::class);
        $property = $reflection->getProperty('id');
        $property->setValue($project, 77);

        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturnMap([[77, $project]]);

        $capturedParams = [];
        $query = $this->createStub(Query::class);
        $query->method('getResult')->willReturn([]);

        $qb = $this->createStub(QueryBuilder::class);
        $qb->method('where')->willReturnSelf();
        $qb->method('andWhere')->willReturnSelf();
        $qb->method('orderBy')->willReturnSelf();
        $qb->method('setMaxResults')->willReturnSelf();
        $qb->method('getQuery')->willReturn($query);
        $qb->method('setParameter')->willReturnCallback(
            function (string $key, mixed $value) use (&$capturedParams, $qb): QueryBuilder {
                $capturedParams[$key] = $value;

                return $qb;
            }
        );

        $issueRepo = $this->createStub(IssueRepository::class);
        $issueRepo->method('createQueryBuilder')->willReturn($qb);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturnCallback(
            fn (mixed $attr, mixed $subject = null): bool => $attr === ProjectVoter::EDIT && $subject === $project
        );

        $em = $this->createStub(EntityManagerInterface::class);
        $exportService = $this->createMock(ReportExportService::class);
        $exportService->expects($this->once())->method('generatePdf');

        $processor = new ReportGenerateProcessor(
            $em,
            $projectRepo,
            $issueRepo,
            $this->createStub(SprintRepository::class),
            $exportService,
            $this->createStorageMock(),
            $security,
            new LocaleResolver(),
        );

        $input = new ReportGenerateInput();
        $input->projectId = 77;
        $input->type = 'activity';
        $input->format = 'pdf';
        $input->setDateFrom(new \DateTimeImmutable('2026-11-01T14:00:00+01:00'));
        $input->setDateTo(new \DateTimeImmutable('2026-11-30T00:00:00Z'));

        $processor->process($input, new Post());

        self::assertInstanceOf(\DateTimeImmutable::class, $capturedParams['dateFrom']);
        self::assertSame('2026-11-01T13:00:00Z', $capturedParams['dateFrom']->format('Y-m-d\TH:i:s\Z'));

        self::assertInstanceOf(\DateTimeImmutable::class, $capturedParams['dateTo']);
        self::assertSame('2026-11-30T23:59:59Z', $capturedParams['dateTo']->format('Y-m-d\TH:i:s\Z'));
    }

    public function testProcessRejectsUnsupportedTypeAndFormat(): void
    {
        $processor = new ReportGenerateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $this->createStub(ProjectRepository::class),
            $this->createStub(IssueRepository::class),
            $this->createStub(SprintRepository::class),
            $this->createStub(ReportExportService::class),
            $this->createStorageMock(),
            $this->createStub(Security::class),
            new LocaleResolver(),
        );

        $badType = new ReportGenerateInput();
        $badType->projectId = 1;
        $badType->type = 'evil';
        $badType->format = 'pdf';

        try {
            $processor->process($badType, new Post());
            self::fail('Expected UnprocessableEntityHttpException for invalid type');
        } catch (UnprocessableEntityHttpException $e) {
            self::assertSame('Unsupported report type.', $e->getMessage());
        }

        $badFormat = new ReportGenerateInput();
        $badFormat->projectId = 1;
        $badFormat->type = 'activity';
        $badFormat->format = 'html';

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Unsupported report format.');
        $processor->process($badFormat, new Post());
    }

    public function testProcessProgressReportExcludesArchivedSprintsAndCapsRows(): void
    {
        $project = new Project();
        (new \ReflectionProperty(Project::class, 'id'))->setValue($project, 123);

        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturnMap([[123, $project]]);

        $sprintRepo = $this->createMock(SprintRepository::class);
        $sprintRepo->expects(self::once())
            ->method('findBy')
            ->with(
                ['project' => $project, 'isArchived' => false],
                ['startDate' => 'DESC'],
                ReportGenerateProcessor::MAX_EXPORT_ROWS,
            )
            ->willReturn([]);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturnCallback(
            fn (mixed $attr, mixed $subject = null): bool => $attr === ProjectVoter::EDIT && $subject === $project
        );

        $exportService = $this->createMock(ReportExportService::class);
        $exportService->expects(self::once())->method('generateCsv');

        $processor = new ReportGenerateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $projectRepo,
            $this->createStub(IssueRepository::class),
            $sprintRepo,
            $exportService,
            $this->createStorageMock(),
            $security,
            new LocaleResolver(),
        );

        $input = new ReportGenerateInput();
        $input->projectId = 123;
        $input->type = 'progress';
        $input->format = 'csv';

        $processor->process($input, new Post());
    }

    public function testProcessEnforcesReportRateLimit(): void
    {
        $project = new Project();
        (new \ReflectionProperty(Project::class, 'id'))->setValue($project, 123);

        $user = (new User())->setEmail('alice@example.com');
        (new \ReflectionProperty(User::class, 'id'))->setValue($user, 9);

        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturnMap([[123, $project]]);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturnCallback(
            fn (mixed $attr, mixed $subject = null): bool => $attr === ProjectVoter::EDIT && $subject === $project
        );
        $security->method('getUser')->willReturn($user);

        $limiter = $this->createStub(LimiterInterface::class);
        $limiter->method('consume')->willReturn(new RateLimit(0, new \DateTimeImmutable('+60 seconds'), false, 10));

        $factory = $this->createStub(RateLimiterFactoryInterface::class);
        $factory->method('create')->willReturn($limiter);

        $processor = new ReportGenerateProcessor(
            $this->createStub(EntityManagerInterface::class),
            $projectRepo,
            $this->createStub(IssueRepository::class),
            $this->createStub(SprintRepository::class),
            $this->createStub(ReportExportService::class),
            $this->createStorageMock(),
            $security,
            new LocaleResolver(),
            $factory,
        );

        $input = new ReportGenerateInput();
        $input->projectId = 123;
        $input->type = 'activity';
        $input->format = 'pdf';

        $this->expectException(TooManyRequestsHttpException::class);
        $processor->process($input, new Post());
    }
}
