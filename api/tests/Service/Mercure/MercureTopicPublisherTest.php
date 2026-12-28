<?php

declare(strict_types=1);

namespace App\Tests\Service\Mercure;

use App\Entity\Chat;
use App\Entity\Organization;
use App\Entity\Project;
use App\Service\Mercure\MercureRecipientResolverInterface;
use App\Service\Mercure\MercureTopicPublisher;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;

final class MercureTopicPublisherTest extends TestCase
{
    public function testPublishToUsersAlwaysPublishesPrivateUpdateWithDeduplicatedUserTopics(): void
    {
        $capturedUpdate = null;
        $hub = $this->createMock(HubInterface::class);
        $hub->expects(self::once())
            ->method('publish')
            ->with(self::callback(static function (Update $update) use (&$capturedUpdate): bool {
                $capturedUpdate = $update;

                return true;
            }))
            ->willReturn('urn:uuid:1');

        $publisher = new MercureTopicPublisher(
            $hub,
            $this->createStub(MercureRecipientResolverInterface::class),
        );

        $publisher->publishToUsers([4, 9, 4, 0, -1], 'projects/12/issues', '{"id":99}');

        self::assertInstanceOf(Update::class, $capturedUpdate);
        self::assertTrue($capturedUpdate->isPrivate());
        self::assertSame(['/users/4/projects/12/issues', '/users/9/projects/12/issues'], $capturedUpdate->getTopics());
        self::assertSame('{"id":99}', $capturedUpdate->getData());
    }

    public function testPublishToUsersSkipsHubCallWhenNoValidRecipients(): void
    {
        $hub = $this->createMock(HubInterface::class);
        $hub->expects(self::never())->method('publish');

        $publisher = new MercureTopicPublisher(
            $hub,
            $this->createStub(MercureRecipientResolverInterface::class),
        );

        $publisher->publishToUsers([], '/organizations', '{}');
    }

    public function testScopedHelpersResolveRecipientsAndPublishPrivateUpdates(): void
    {
        $org = new Organization();
        $project = new Project();
        $chat = new Chat();

        $resolver = $this->createMock(MercureRecipientResolverInterface::class);
        $resolver->expects(self::once())
            ->method('resolveOrganizationRecipientIds')
            ->with($org, [])
            ->willReturn([1, 2]);
        $resolver->expects(self::once())
            ->method('resolveProjectRecipientIds')
            ->with($project, [])
            ->willReturn([2, 3]);
        $resolver->expects(self::once())
            ->method('resolveChatRecipientIds')
            ->with($chat, [5])
            ->willReturn([2, 5]);

        $published = [];
        $hub = $this->createMock(HubInterface::class);
        $hub->expects(self::exactly(3))
            ->method('publish')
            ->willReturnCallback(static function (Update $update) use (&$published): string {
                $published[] = $update;

                return 'urn:uuid:ok';
            });

        $publisher = new MercureTopicPublisher($hub, $resolver);

        $publisher->publishToOrganizationMembers($org, '/organizations', '{"org":1}');
        $publisher->publishToProjectMembers($project, '/projects/7/sprints', '{"sprint":1}');
        $publisher->publishToChatMembers($chat, '/chats/9', '{"msg":1}', [5]);

        self::assertSame(['/users/1/organizations', '/users/2/organizations'], $published[0]->getTopics());
        self::assertTrue($published[0]->isPrivate());
        self::assertSame(['/users/2/projects/7/sprints', '/users/3/projects/7/sprints'], $published[1]->getTopics());
        self::assertTrue($published[1]->isPrivate());
        self::assertSame(['/users/2/chats/9', '/users/5/chats/9'], $published[2]->getTopics());
        self::assertTrue($published[2]->isPrivate());
    }
}
