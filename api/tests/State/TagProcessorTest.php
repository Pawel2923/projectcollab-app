<?php

declare(strict_types=1);

namespace App\Tests\State;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Entity\Issue;
use App\Entity\Project;
use App\Entity\Tag;
use App\State\TagProcessor;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\Persistence\ManagerRegistry;
use Doctrine\Persistence\ObjectManager;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

final class TagProcessorTest extends TestCase
{
    public function testPostDeniesUserWithoutIssueEditPermission(): void
    {
        $project = $this->createProject(3);
        $issue = $this->createIssue(5, $project);

        $tag = new Tag();
        $tag->setTitle('bug');
        $tag->setIssue($issue);

        $processor = $this->createProcessor(canEditIssue: false, canEditProject: false);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($tag, new Post());
    }

    public function testPostAllowsUserWithIssueEditPermissionAndDerivesProject(): void
    {
        $project = $this->createProject(3);
        $issue = $this->createIssue(5, $project);

        $tag = new Tag();
        $tag->setTitle('bug');
        $tag->setIssue($issue);

        $processor = $this->createProcessor(canEditIssue: true, canEditProject: false);

        $result = $processor->process($tag, new Post());
        self::assertSame($tag, $result);
        self::assertSame($project, $result->getProject());
        self::assertCount(1, $tag->getIssueTags());
    }

    public function testPostRejectsMismatchedProjectAndIssueProject(): void
    {
        $projectA = $this->createProject(3);
        $projectB = $this->createProject(9);
        $issue = $this->createIssue(5, $projectA);

        $tag = new Tag();
        $tag->setTitle('bug');
        $tag->setProject($projectB);
        $tag->setIssue($issue);

        $processor = $this->createProcessor(canEditIssue: true, canEditProject: true);

        $this->expectException(UnprocessableEntityHttpException::class);
        $processor->process($tag, new Post());
    }

    public function testPostAllowsProjectScopedCreationWithProjectEditPermission(): void
    {
        $project = $this->createProject(3);

        $tag = new Tag();
        $tag->setTitle('backend');
        $tag->setProject($project);

        $processor = $this->createProcessor(canEditIssue: false, canEditProject: true);

        $result = $processor->process($tag, new Post());
        self::assertSame($project, $result->getProject());
        self::assertSame('#E0E0E0', $result->getBackgroundColor());
    }

    public function testPatchDeniesUserWithoutProjectEditPermission(): void
    {
        $project = $this->createProject(3);

        $tag = new Tag();
        (new ReflectionProperty($tag, 'id'))->setValue($tag, 12);
        $tag->setTitle('renamed');
        $tag->setProject($project);

        $processor = $this->createProcessor(canEditIssue: false, canEditProject: false);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($tag, new Patch());
    }

    public function testPatchAllowsUserWithProjectEditPermission(): void
    {
        $project = $this->createProject(3);

        $tag = new Tag();
        (new ReflectionProperty($tag, 'id'))->setValue($tag, 12);
        $tag->setTitle('renamed');
        $tag->setProject($project);

        $processor = $this->createProcessor(canEditIssue: false, canEditProject: true);

        $result = $processor->process($tag, new Patch());
        self::assertSame($tag, $result);
    }

    private function createProcessor(bool $canEditIssue, bool $canEditProject): TagProcessor
    {
        $objectManager = $this->createStub(ObjectManager::class);
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturnCallback(
            static fn(string $attribute): bool => match ($attribute) {
                'ISSUE_EDIT' => $canEditIssue,
                'PROJECT_EDIT' => $canEditProject,
                default => false,
            }
        );

        return new TagProcessor(
            new PersistProcessor($managerRegistry),
            $this->createStub(EntityManagerInterface::class),
            new NullLogger(),
            $security
        );
    }

    private function createProject(int $id): Project
    {
        $project = new Project();
        (new ReflectionProperty($project, 'id'))->setValue($project, $id);

        return $project;
    }

    private function createIssue(int $id, Project $project): Issue
    {
        $issue = new Issue();
        (new ReflectionProperty($issue, 'id'))->setValue($issue, $id);
        $issue->setProject($project);

        return $issue;
    }
}
