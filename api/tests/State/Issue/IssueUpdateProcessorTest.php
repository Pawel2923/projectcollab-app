<?php

declare(strict_types=1);

namespace App\Tests\State\Issue;

use ApiPlatform\Metadata\Patch;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Issue;
use App\Entity\Organization;
use App\Entity\Project;
use App\Entity\Tag;
use App\Security\RoleHierarchy;
use App\Security\Voter\IssueVoter;
use App\Service\Issue\IssueIntegrityValidator;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\SoftDelete\IssueSoftDeleteService;
use App\State\Issue\IssueUpdateProcessor;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use Doctrine\ORM\UnitOfWork;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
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

        $publisher = $this->createMock(MercureTopicPublisherInterface::class);
        $publisher->expects(self::never())->method('publishToProjectMembers');

        $processor = new IssueUpdateProcessor(
            $persistProcessor,
            $em,
            new NullLogger(),
            new IssueSoftDeleteService($em),
            $publisher,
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
            $this->createStub(MercureTopicPublisherInterface::class),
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

        $publisher = $this->createMock(MercureTopicPublisherInterface::class);
        $publisher->expects(self::once())
            ->method('publishToProjectMembers')
            ->with($project, '/projects/1/issues', '{}')
            ->willReturnCallback(static function () use (&$events): void {
                $events[] = 'mercure';
            });

        $processor = new IssueUpdateProcessor(
            $persistProcessor,
            $em,
            new NullLogger(),
            new IssueSoftDeleteService($em),
            $publisher,
            $serializer,
            $this->createStub(Security::class),
            new IssueIntegrityValidator(new RoleHierarchy()),
        );

        $processor->process($issue, new Patch());

        self::assertSame(['persist', 'mercure'], $events);
    }

    public function testRejectsAssigningTagFromAnotherProject(): void
    {
        $projectA = $this->createProject(1);
        $projectB = $this->createProject(2);
        $issue = $this->createIssue(10, $projectA);

        $foreignTag = (new Tag())->setTitle('foreign')->setProject($projectB);
        $this->setEntityId($foreignTag, 99);

        $tagRepo = $this->createStub(EntityRepository::class);
        $tagRepo->method('find')->willReturnMap([[99, $foreignTag]]);

        $uow = $this->createStub(UnitOfWork::class);
        $uow->method('getOriginalEntityData')->willReturn(['isArchived' => false]);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getUnitOfWork')->willReturn($uow);
        $em->method('getRepository')->willReturn($tagRepo);

        $processor = new IssueUpdateProcessor(
            $this->createStub(ProcessorInterface::class),
            $em,
            new NullLogger(),
            new IssueSoftDeleteService($em),
            $this->createStub(MercureTopicPublisherInterface::class),
            $this->createStub(SerializerInterface::class),
            $this->createStub(Security::class),
            new IssueIntegrityValidator(new RoleHierarchy()),
        );

        $request = Request::create(
            '/core-api/issues/10',
            'PATCH',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'application/merge-patch+json'],
            json_encode(['tags' => ['/core-api/tags/99']], JSON_THROW_ON_ERROR),
        );

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Tag must belong to the same project as the issue.');
        $processor->process($issue, new Patch(), [], ['request' => $request]);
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
