<?php

declare(strict_types=1);

namespace App\Tests\State\Comment;

use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Comment;
use App\Entity\Issue;
use App\Entity\Project;
use App\Entity\User;
use App\Security\Voter\CommentVoter;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\State\Comment\CommentCreateProcessor;
use App\State\CommentUpdateProcessor;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\UnitOfWork;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;
use Symfony\Component\Serializer\SerializerInterface;

final class CommentProcessorsTest extends TestCase
{
    public function testCommentCreateProcessorReturnsPersistedComment(): void
    {
        $user = (new User())->setEmail('author@example.com');
        $project = (new Project())->setName('Proj');
        $this->setEntityId($project, 3);
        $issue = (new Issue())->setTitle('Active issue')->setProject($project);
        $this->setEntityId($issue, 5);
        $comment = (new Comment())->setContent('Hello world')->setIssue($issue);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('persist')->with($comment);
        $em->expects(self::once())->method('flush');

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($user);

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{}');

        $publisher = $this->createMock(MercureTopicPublisherInterface::class);
        $publisher->expects(self::once())
            ->method('publishToProjectMembers')
            ->with($project, '/projects/3/issues/5/comments', '{}');

        $processor = new CommentCreateProcessor($em, new NullLogger(), $security, $publisher, $serializer);
        $result = $processor->process($comment, new Post());

        self::assertSame($comment, $result);
        self::assertSame($user, $result->getCommenter());
    }

    public function testCommentCreateProcessorRejectsArchivedIssue(): void
    {
        $issue = (new Issue())->setTitle('Archived')->setIsArchived(true);
        $comment = (new Comment())->setContent('Hello')->setIssue($issue);

        $processor = new CommentCreateProcessor(
            $this->createStub(EntityManagerInterface::class),
            new NullLogger(),
            $this->createStub(Security::class),
            $this->createStub(MercureTopicPublisherInterface::class),
            $this->createStub(SerializerInterface::class),
        );

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Cannot add a comment to an archived issue.');
        $processor->process($comment, new Post());
    }

    public function testCommentUpdateProcessorEnforcesCommentDeleteOnArchive(): void
    {
        $issue = (new Issue())->setTitle('Active');
        $comment = (new Comment())->setContent('Hi')->setIssue($issue)->setIsArchived(true);

        $uow = $this->createStub(UnitOfWork::class);
        $uow->method('getOriginalEntityData')->willReturn(['isArchived' => false]);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getUnitOfWork')->willReturn($uow);

        $security = $this->createMock(Security::class);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(CommentVoter::DELETE, $comment)
            ->willReturn(false);

        $processor = new CommentUpdateProcessor(
            new NullLogger(),
            $this->createStub(ProcessorInterface::class),
            $this->createStub(MercureTopicPublisherInterface::class),
            $this->createStub(SerializerInterface::class),
            $em,
            $security,
        );

        $this->expectException(AccessDeniedException::class);
        $processor->process($comment, new Patch());
    }

    private function setEntityId(object $entity, int $id): void
    {
        $ref = new ReflectionProperty($entity, 'id');
        $ref->setValue($entity, $id);
    }
}
