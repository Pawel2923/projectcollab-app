<?php

declare(strict_types=1);

namespace App\Tests\State\Sprint;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Doctrine\Common\State\RemoveProcessor;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Post;
use App\Entity\Issue;
use App\Entity\IssueSprint;
use App\Entity\Project;
use App\Entity\Sprint;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\State\Sprint\IssueSprintProcessor;
use Doctrine\Persistence\ManagerRegistry;
use Doctrine\Persistence\ObjectManager;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Serializer\SerializerInterface;

final class IssueSprintProcessorTest extends TestCase
{
    public function testCreateRejectsUserWithoutSprintEditPermission(): void
    {
        $sprint = (new Sprint())->setName('Sprint 1');
        $issueSprint = (new IssueSprint())->setSprint($sprint);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with('SPRINT_EDIT', $sprint)
            ->willReturn(false);

        $processor = $this->createProcessor($security);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($issueSprint, new Post());
    }

    public function testDeleteRejectsUserWithoutSprintEditPermission(): void
    {
        $sprint = (new Sprint())->setName('Sprint 1');
        $issueSprint = (new IssueSprint())->setSprint($sprint);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with('SPRINT_EDIT', $sprint)
            ->willReturn(false);

        $processor = $this->createProcessor($security);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($issueSprint, new Delete());
    }

    public function testCreateRejectsCrossProjectIssueAssignment(): void
    {
        $projectA = new Project();
        (new ReflectionProperty($projectA, 'id'))->setValue($projectA, 7);
        $projectB = new Project();
        (new ReflectionProperty($projectB, 'id'))->setValue($projectB, 8);

        $sprint = (new Sprint())->setName('Sprint 1')->setProject($projectA);
        $issue = (new Issue())->setTitle('Foreign Issue')->setProject($projectB);
        $issueSprint = (new IssueSprint())->setSprint($sprint)->setIssue($issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $processor = $this->createProcessor($security);

        $this->expectException(UnprocessableEntityHttpException::class);
        $processor->process($issueSprint, new Post());
    }

    public function testCreateRejectsUserWithoutIssueEditPermission(): void
    {
        $project = new Project();
        (new ReflectionProperty($project, 'id'))->setValue($project, 7);
        $sprint = (new Sprint())->setName('Sprint 1')->setProject($project);
        $issue = (new Issue())->setTitle('Issue 1')->setProject($project);
        $issueSprint = (new IssueSprint())->setSprint($sprint)->setIssue($issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturnCallback(
            static fn(string $attribute): bool => $attribute === 'SPRINT_EDIT'
        );

        $processor = $this->createProcessor($security);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($issueSprint, new Post());
    }

    public function testCreateAllowsUserWithSprintAndIssueEditPermissions(): void
    {
        $project = new Project();
        (new ReflectionProperty($project, 'id'))->setValue($project, 7);
        $sprint = (new Sprint())->setName('Sprint 1')->setProject($project);
        $issue = (new Issue())->setTitle('Issue 1')->setProject($project);
        $issueSprint = (new IssueSprint())->setSprint($sprint)->setIssue($issue);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(true);

        $objectManager = $this->createMock(ObjectManager::class);
        $objectManager->expects(self::once())->method('persist')->with($issueSprint);
        $objectManager->expects(self::once())->method('flush');

        $publisher = $this->createMock(MercureTopicPublisherInterface::class);
        $publisher->expects(self::once())
            ->method('publishToProjectMembers')
            ->with($project, '/projects/7/issues', '{}');

        $processor = $this->createProcessor($security, $objectManager, $publisher);
        $result = $processor->process($issueSprint, new Post());

        self::assertSame($issueSprint, $result);
    }

    private function createProcessor(
        Security $security,
        ?ObjectManager $objectManager = null,
        ?MercureTopicPublisherInterface $publisher = null,
    ): IssueSprintProcessor {
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager ?? $this->createStub(ObjectManager::class));

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{}');

        return new IssueSprintProcessor(
            new PersistProcessor($managerRegistry),
            new RemoveProcessor($managerRegistry),
            $publisher ?? $this->createStub(MercureTopicPublisherInterface::class),
            $serializer,
            new NullLogger(),
            $security
        );
    }
}
