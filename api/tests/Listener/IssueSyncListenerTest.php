<?php

namespace App\Tests\Listener;

use App\Entity\Issue;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\User;
use App\Listener\IssueSyncListener;
use App\Message\CleanupProjectCalendarMessage;
use App\Message\SyncIssueCalendarMessage;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Event\PostFlushEventArgs;
use Doctrine\ORM\Event\PostPersistEventArgs;
use Doctrine\ORM\Event\PreRemoveEventArgs;
use Doctrine\ORM\Event\PreUpdateEventArgs;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use ReflectionProperty;
use Symfony\Component\Messenger\Envelope;
use Symfony\Component\Messenger\MessageBusInterface;

final class IssueSyncListenerTest extends TestCase
{
    private function setId(object $entity, int $id): void
    {
        (new ReflectionProperty($entity, 'id'))->setValue($entity, $id);
    }

    public function testDispatchesIssueSyncAndMemberCleanupStrictlyInPostFlush(): void
    {
        $dispatched = [];
        $bus = $this->createMock(MessageBusInterface::class);
        $bus->method('dispatch')->willReturnCallback(function (object $message) use (&$dispatched): Envelope {
            $dispatched[] = $message;

            return new Envelope($message);
        });

        $listener = new IssueSyncListener($bus, $this->createStub(LoggerInterface::class));
        $em = $this->createStub(EntityManagerInterface::class);

        $project = new Project();
        $this->setId($project, 7);

        $issue = (new Issue())
            ->setProject($project)
            ->setStartDate(new DateTimeImmutable('2026-12-10'));
        $this->setId($issue, 55);

        $user = (new User())->setEmail('removed@example.com');
        $this->setId($user, 9);
        $member = (new ProjectMember())->setMember($user)->setProject($project);

        // Trigger postPersist + preUpdate (same issue -> deduplicated!) + preRemove (member)
        $listener->postPersist(new PostPersistEventArgs($issue, $em));
        $changeSet = ['title' => ['Old', 'New']];
        $listener->preUpdate(new PreUpdateEventArgs($issue, $em, $changeSet));
        $listener->preRemove(new PreRemoveEventArgs($member, $em));

        // Nothing should be dispatched before postFlush!
        self::assertSame([], $dispatched);

        $listener->postFlush(new PostFlushEventArgs($em));

        self::assertCount(2, $dispatched);
        self::assertInstanceOf(SyncIssueCalendarMessage::class, $dispatched[0]);
        self::assertSame(55, $dispatched[0]->getIssueId());
        self::assertSame(7, $dispatched[0]->getProjectId());

        self::assertInstanceOf(CleanupProjectCalendarMessage::class, $dispatched[1]);
        self::assertSame(9, $dispatched[1]->getUserId());
        self::assertSame(7, $dispatched[1]->getProjectId());

        // Second postFlush with no changes dispatches nothing (buffers cleared).
        $dispatched = [];
        $listener->postFlush(new PostFlushEventArgs($em));
        self::assertSame([], $dispatched);
    }
}
