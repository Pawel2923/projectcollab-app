<?php

declare(strict_types=1);

namespace App\Tests\State\Issue;

use ApiPlatform\Metadata\Patch;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Issue;
use App\Entity\Organization;
use App\Entity\Project;
use App\Security\RoleHierarchy;
use App\Security\Voter\IssueVoter;
use App\Service\Issue\IssueIntegrityValidator;
use App\Service\SoftDelete\IssueSoftDeleteService;
use App\State\Issue\IssueUpdateProcessor;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\UnitOfWork;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\Serializer\SerializerInterface;

final class IssueUpdateProcessorTest extends TestCase
{
    public function testDeniesArchivingWithoutIssueDeletePermission(): void
    {
        $project = $this->createProject(1);
        $issue = $this->createIssue(10, $project)->setIsArchived(true);

        $uow = $this->createStub(UnitOfWork::class);
        $uow->method('getOriginalEntityData')->willReturn(['isArchived' => false]);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getUnitOfWork')->willReturn($uow);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::DELETE, $issue)
            ->willReturn(false);

        $persistProcessor = $this->createMock(ProcessorInterface::class);
        $persistProcessor->expects(self::never())->method('process');

        $hub = $this->createMock(HubInterface::class);
        $hub->expects(self::never())->method('publish');

        $processor = new IssueUpdateProcessor(
            $persistProcessor,
            $em,
            new NullLogger(),
            new IssueSoftDeleteService($em),
            $hub,
            $this->createStub(SerializerInterface::class),
            $security,
            new IssueIntegrityValidator(new RoleHierarchy()),
        );

        $this->expectException(AccessDeniedException::class);
        $processor->process($issue, new Patch());
    }

    public function testRejectsEditingAlreadyArchivedIssue(): void
    {
        $project = $this->createProject(1);
        $issue = $this->createIssue(10, $project)->setIsArchived(true);

        $uow = $this->createStub(UnitOfWork::class);
        $uow->method('getOriginalEntityData')->willReturn(['isArchived' => true]);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getUnitOfWork')->willReturn($uow);

        $processor = new IssueUpdateProcessor(
            $this->createStub(ProcessorInterface::class),
            $em,
            new NullLogger(),
            new IssueSoftDeleteService($em),
            $this->createStub(HubInterface::class),
            $this->createStub(SerializerInterface::class),
            $this->createStub(Security::class),
            new IssueIntegrityValidator(new RoleHierarchy()),
        );

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Archived issues cannot be modified.');
        $processor->process($issue, new Patch());
    }

    public function testPublishesMercureOnlyAfterPersisting(): void
    {
        $project = $this->createProject(1);
        $issue = $this->createIssue(10, $project);
        $events = [];

        $uow = $this->createStub(UnitOfWork::class);
        $uow->method('getOriginalEntityData')->willReturn(['isArchived' => false]);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getUnitOfWork')->willReturn($uow);

        $persistProcessor = $this->createMock(ProcessorInterface::class);
        $persistProcessor->expects(self::once())
            ->method('process')
            ->willReturnCallback(static function (mixed $data) use (&$events): mixed {
                $events[] = 'persist';
                return $data;
            });

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{}');

        $hub = $this->createMock(HubInterface::class);
        $hub->expects(self::once())
            ->method('publish')
            ->willReturnCallback(static function () use (&$events): string {
                $events[] = 'mercure';
                return 'id';
            });

        $processor = new IssueUpdateProcessor(
            $persistProcessor,
            $em,
            new NullLogger(),
            new IssueSoftDeleteService($em),
            $hub,
            $serializer,
            $this->createStub(Security::class),
            new IssueIntegrityValidator(new RoleHierarchy()),
        );

        $processor->process($issue, new Patch());

        self::assertSame(['persist', 'mercure'], $events);
    }

    private function createProject(int $id): Project
    {
        $org = (new Organization())->setName('Org');
        $this->setEntityId($org, $id);
        $project = (new Project())->setName('Proj')->setOrganization($org);
        $this->setEntityId($project, $id);
        return $project;
    }

    private function createIssue(int $id, Project $project): Issue
    {
        $issue = (new Issue())->setTitle('Issue')->setProject($project);
        $this->setEntityId($issue, $id);
        return $issue;
    }

    private function setEntityId(object $entity, int $id): void
    {
        $ref = new ReflectionProperty($entity, 'id');
        $ref->setValue($entity, $id);
    }
}
