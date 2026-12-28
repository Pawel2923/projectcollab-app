<?php

declare(strict_types=1);

namespace App\Tests\State\Message;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Post;
use App\Entity\Chat;
use App\Entity\ChatMember;
use App\Entity\Message;
use App\Entity\User;
use App\Repository\ChatMemberRepository;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\State\Message\MessageCreateProcessor;
use Doctrine\Persistence\ManagerRegistry;
use Doctrine\Persistence\ObjectManager;
use PHPUnit\Framework\TestCase;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Serializer\SerializerInterface;

final class MessageCreateProcessorTest extends TestCase
{
    public function testRejectsParentMessageFromDifferentChat(): void
    {
        $chatA = new Chat();
        (new ReflectionProperty($chatA, 'id'))->setValue($chatA, 10);
        $chatB = new Chat();
        (new ReflectionProperty($chatB, 'id'))->setValue($chatB, 20);

        $user = (new User())->setEmail('alice@example.com');
        $chatMember = (new ChatMember())->setChat($chatA)->setMember($user);

        $foreignParent = (new Message())->setChat($chatB)->setContent('Secret from chat B');
        $message = (new Message())->setChat($chatA)->setParent($foreignParent)->setContent('Reply');

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($user);

        $chatMemberRepo = $this->createStub(ChatMemberRepository::class);
        $chatMemberRepo->method('findBy')->willReturn([$chatMember]);

        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($this->createStub(ObjectManager::class));

        $publisher = $this->createMock(MercureTopicPublisherInterface::class);
        $publisher->expects(self::never())->method('publishToChatMembers');

        $processor = new MessageCreateProcessor(
            $security,
            $chatMemberRepo,
            new PersistProcessor($managerRegistry),
            $publisher,
            $this->createStub(SerializerInterface::class),
        );

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Parent message must belong to the same chat.');
        $processor->process($message, new Post());
    }

    public function testAllowsSameChatParentAndPublishesPrivateChatUpdate(): void
    {
        $chat = new Chat();
        (new ReflectionProperty($chat, 'id'))->setValue($chat, 10);

        $user = (new User())->setEmail('alice@example.com');
        $chatMember = (new ChatMember())->setChat($chat)->setMember($user);

        $sameChatParent = (new Message())->setChat($chat)->setContent('Hello');
        $message = (new Message())->setChat($chat)->setParent($sameChatParent)->setContent('Reply');

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($user);

        $chatMemberRepo = $this->createStub(ChatMemberRepository::class);
        $chatMemberRepo->method('findBy')->willReturn([$chatMember]);

        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($this->createStub(ObjectManager::class));

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{"content":"Reply"}');

        $publisher = $this->createMock(MercureTopicPublisherInterface::class);
        $publisher->expects(self::once())
            ->method('publishToChatMembers')
            ->with($chat, '/chats/10', '{"content":"Reply"}');

        $processor = new MessageCreateProcessor(
            $security,
            $chatMemberRepo,
            new PersistProcessor($managerRegistry),
            $publisher,
            $serializer,
        );

        $result = $processor->process($message, new Post());
        self::assertSame($message, $result);
        self::assertSame($chatMember, $result->getSender());
    }
}
