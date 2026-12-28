<?php

declare(strict_types=1);

namespace App\Tests\Serializer;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Patch;
use App\Entity\Chat;
use App\Entity\Message;
use App\Entity\User;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\State\Message\MessageUpdateProcessor;
use DateTimeImmutable;
use Doctrine\Persistence\ManagerRegistry;
use Doctrine\Persistence\ObjectManager;
use ReflectionProperty;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Serializer\Normalizer\AbstractNormalizer;
use Symfony\Component\Serializer\SerializerInterface;

final class MessageSerializationTest extends KernelTestCase
{
    public function testMessageReadSerializationIncludesIsDeletedFlag(): void
    {
        self::bootKernel();

        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);

        $deletedMessage = $this->createMessageWithIds(42, 5, true);
        $deletedPayload = json_decode(
            $serializer->serialize($deletedMessage, 'jsonld', ['groups' => ['message:read']]),
            true,
            512,
            \JSON_THROW_ON_ERROR
        );

        self::assertArrayHasKey('isDeleted', $deletedPayload);
        self::assertTrue($deletedPayload['isDeleted']);
        self::assertArrayNotHasKey('deleted', $deletedPayload);

        $activeMessage = $this->createMessageWithIds(43, 5, false);
        $activePayload = json_decode(
            $serializer->serialize($activeMessage, 'jsonld', ['groups' => ['message:read']]),
            true,
            512,
            \JSON_THROW_ON_ERROR
        );

        self::assertArrayHasKey('isDeleted', $activePayload);
        self::assertFalse($activePayload['isDeleted']);
        self::assertArrayNotHasKey('deleted', $activePayload);
    }

    public function testMessageUpdateDeserializationSetsIsDeletedToTrue(): void
    {
        self::bootKernel();

        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);

        $existing = $this->createMessageWithIds(42, 5, false);

        /** @var Message $updated */
        $updated = $serializer->deserialize(
            json_encode(['isDeleted' => true], \JSON_THROW_ON_ERROR),
            Message::class,
            'json',
            [
                'groups' => ['message:update'],
                AbstractNormalizer::OBJECT_TO_POPULATE => $existing,
            ]
        );

        self::assertTrue($updated->isDeleted());
    }

    public function testMessageUpdateProcessorPublishesMercureUpdateWithIsDeletedTrue(): void
    {
        self::bootKernel();

        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);

        $message = $this->createMessageWithIds(42, 7, true);
        $user = new User();

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($user);

        $objectManager = $this->createStub(ObjectManager::class);
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager);
        $persistProcessor = new PersistProcessor($managerRegistry);

        $publishedTopicSuffix = null;
        $publishedData = null;
        $publisher = $this->createMock(MercureTopicPublisherInterface::class);
        $publisher->expects(self::once())
            ->method('publishToChatMembers')
            ->with(
                $message->getChat(),
                '/chats/7',
                self::callback(static function (string $data) use (&$publishedData): bool {
                    $publishedData = $data;
                    return true;
                }),
            )
            ->willReturnCallback(static function (Chat $chat, string $topicSuffix) use (&$publishedTopicSuffix): void {
                $publishedTopicSuffix = $topicSuffix;
            });

        $processor = new MessageUpdateProcessor(
            $security,
            $persistProcessor,
            $publisher,
            $serializer
        );

        $processor->process($message, new Patch());

        self::assertSame('/chats/7', $publishedTopicSuffix);
        self::assertIsString($publishedData);

        $payload = json_decode($publishedData, true, 512, \JSON_THROW_ON_ERROR);
        self::assertArrayHasKey('isDeleted', $payload);
        self::assertTrue($payload['isDeleted']);
    }

    private function createMessageWithIds(int $messageId, int $chatId, bool $isDeleted): Message
    {
        $chat = new Chat();
        (new ReflectionProperty($chat, 'id'))->setValue($chat, $chatId);

        $message = new Message();
        (new ReflectionProperty($message, 'id'))->setValue($message, $messageId);
        $message->setChat($chat);
        $message->setContent('Test message');
        $message->setIsDeleted($isDeleted);
        $message->setCreatedAt(new DateTimeImmutable('2026-12-04T07:00:00Z'));

        return $message;
    }
}
