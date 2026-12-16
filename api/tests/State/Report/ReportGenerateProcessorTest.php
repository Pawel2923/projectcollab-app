<?php

namespace App\Tests\State\Report;

use ApiPlatform\Metadata\Post;
use App\DTO\ReportGenerateInput;
use App\Entity\Project;
use App\Entity\Report;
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
            $this->createMock(EntityManagerInterface::class),
            $this->createMock(ProjectRepository::class),
            $this->createMock(IssueRepository::class),
            $this->createMock(SprintRepository::class),
            $this->createMock(ReportExportService::class),
            $this->createStorageMock(),
            $this->createMock(Security::class),
            new LocaleResolver(),
        );

        $this->expectException(BadRequestHttpException::class);
        $processor->process(new \stdClass(), new Post());
    }

    public function testProcessThrowsBadRequestWhenProjectIdMissing(): void
    {
        $processor = new ReportGenerateProcessor(
            $this->createMock(EntityManagerInterface::class),
            $this->createMock(ProjectRepository::class),
            $this->createMock(IssueRepository::class),
            $this->createMock(SprintRepository::class),
            $this->createMock(ReportExportService::class),
            $this->createStorageMock(),
            $this->createMock(Security::class),
            new LocaleResolver(),
        );

        $input = new ReportGenerateInput();
        $input->projectId = null;

        $this->expectException(BadRequestHttpException::class);
        $processor->process($input, new Post());
    }

    public function testProcessThrowsNotFoundWhenProjectDoesNotExist(): void
    {
        $projectRepo = $this->createMock(ProjectRepository::class);
        $projectRepo->method('find')->with(999)->willReturn(null);

        $processor = new ReportGenerateProcessor(
            $this->createMock(EntityManagerInterface::class),
            $projectRepo,
            $this->createMock(IssueRepository::class),
            $this->createMock(SprintRepository::class),
            $this->createMock(ReportExportService::class),
            $this->createStorageMock(),
            $this->createMock(Security::class),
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
        $projectRepo = $this->createMock(ProjectRepository::class);
        $projectRepo->method('find')->with(123)->willReturn($project);

        $security = $this->createMock(Security::class);
        $security->method('isGranted')->willReturn(false);

        $processor = new ReportGenerateProcessor(
            $this->createMock(EntityManagerInterface::class),
            $projectRepo,
            $this->createMock(IssueRepository::class),
            $this->createMock(SprintRepository::class),
            $this->createMock(ReportExportService::class),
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
        $property->setAccessible(true);
        $property->setValue($project, 123);

        $projectRepo = $this->createMock(ProjectRepository::class);
        $projectRepo->method('find')->with(123)->willReturn($project);

        $sprintRepo = $this->createMock(SprintRepository::class);
        $sprintRepo->method('findBy')->willReturn([]);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects($this->once())->method('persist');
        $em->expects($this->once())->method('flush');

        $security = $this->createMock(Security::class);
        $security->method('isGranted')->willReturnCallback(
            fn (mixed $attr, mixed $subject = null): bool => $attr === ProjectVoter::EDIT && $subject === $project
        );

        $exportService = $this->createMock(ReportExportService::class);
        $exportService->expects($this->once())
            ->method('generatePdf')
            ->with(
                self::isType('string'),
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
            $this->createMock(IssueRepository::class),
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
        $property->setAccessible(true);
        $property->setValue($project, 77);

        $projectRepo = $this->createMock(ProjectRepository::class);
        $projectRepo->method('find')->with(77)->willReturn($project);

        $capturedParams = [];
        $query = $this->createMock(Query::class);
        $query->method('getResult')->willReturn([]);

        $qb = $this->createMock(QueryBuilder::class);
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

        $issueRepo = $this->createMock(IssueRepository::class);
        $issueRepo->method('createQueryBuilder')->willReturn($qb);

        $security = $this->createMock(Security::class);
        $security->method('isGranted')->willReturnCallback(
            fn (mixed $attr, mixed $subject = null): bool => $attr === ProjectVoter::EDIT && $subject === $project
        );

        $em = $this->createMock(EntityManagerInterface::class);
        $exportService = $this->createMock(ReportExportService::class);
        $exportService->expects($this->once())->method('generatePdf');

        $processor = new ReportGenerateProcessor(
            $em,
            $projectRepo,
            $issueRepo,
            $this->createMock(SprintRepository::class),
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
}
