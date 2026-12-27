<?php

declare(strict_types=1);

namespace App\Tests\State;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Entity\Issue;
use App\Entity\IssueTag;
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

final class TagProcessorTest extends TestCase
{
    public function testPostDeniesUserWithoutIssueEditPermission(): void
    {
        $issue = new Issue();
        (new ReflectionProperty($issue, 'id'))->setValue($issue, 5);

        $tag = new Tag();
        $tag->setTitle('bug');
        $tag->setIssue($issue);

        $processor = $this->createProcessor(canEditIssue: false);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($tag, new Post());
    }

    public function testPostAllowsUserWithIssueEditPermission(): void
    {
        $issue = new Issue();
        (new ReflectionProperty($issue, 'id'))->setValue($issue, 5);

        $tag = new Tag();
        $tag->setTitle('bug');
        $tag->setIssue($issue);

        $processor = $this->createProcessor(canEditIssue: true);

        $result = $processor->process($tag, new Post());
        self::assertSame($tag, $result);
        self::assertCount(1, $tag->getIssueTags());
    }

    public function testPatchDeniesUserWithoutIssueEditOnLinkedIssues(): void
    {
        $issue = new Issue();
        (new ReflectionProperty($issue, 'id'))->setValue($issue, 5);

        $tag = new Tag();
        (new ReflectionProperty($tag, 'id'))->setValue($tag, 12);
        $tag->setTitle('renamed');

        $issueTag = new IssueTag();
        $issueTag->setIssue($issue);
        $tag->addIssueTag($issueTag);

        $processor = $this->createProcessor(canEditIssue: false);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($tag, new Patch());
    }

    private function createProcessor(bool $canEditIssue): TagProcessor
    {
        $objectManager = $this->createStub(ObjectManager::class);
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturnCallback(
            static fn(string $attribute): bool => $attribute === 'ISSUE_EDIT' && $canEditIssue
        );

        return new TagProcessor(
            new PersistProcessor($managerRegistry),
            $this->createStub(EntityManagerInterface::class),
            new NullLogger(),
            $security
        );
    }
}
