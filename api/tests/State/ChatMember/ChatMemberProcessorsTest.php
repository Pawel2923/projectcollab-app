<?php

declare(strict_types=1);

namespace App\Tests\State\ChatMember;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Doctrine\Common\State\RemoveProcessor;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Post;
use App\Entity\Chat;
use App\Entity\ChatMember;
use App\Entity\ChatRole;
use App\Entity\Message;
use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\User;
use App\Repository\ChatMemberRepository;
use App\Repository\ChatRoleRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\ProjectMemberRepository;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\RoleCacheService;
use App\State\ChatMember\ChatMemberInviteProcessor;
use App\State\ChatMember\ChatMemberRemoveProcessor;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Query;
use Doctrine\Persistence\ManagerRegistry;
use Doctrine\Persistence\ObjectManager;
use ReflectionProperty;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\Serializer\SerializerInterface;

final class ChatMemberProcessorsTest extends KernelTestCase
{
    public function testRegularGroupChatParticipantCanInviteOrganizationMember(): void
    {
        self::bootKernel();
        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);

        $org = $this->createOrganization(1);
        $chat = $this->createChat(22, Chat::TYPE_GROUP, $org);

        $inviter = $this->createUser(42, 'member@example.com', 'RegularMember');
        $inviterRole = $this->createRole('MEMBER');
        $inviterMembership = $this->createChatMember(10, $chat, $inviter, $inviterRole);

        $invitedUser = $this->createUser(8, 'carol@example.com', 'Carol Danvers');

        $newChatMember = new ChatMember();
        (new ReflectionProperty($newChatMember, 'id'))->setValue($newChatMember, 11);
        $newChatMember->setChat($chat);
        $newChatMember->setMember($invitedUser);
        $newChatMember->setJoinedAtValue();

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($inviter);

        $chatMemberRepo = $this->createStub(ChatMemberRepository::class);
        $chatMemberRepo->method('findBy')->willReturnCallback(
            static function (array $criteria) use ($inviter, $inviterMembership): array {
                if (($criteria['member'] ?? null) === $inviter) {
                    return [$inviterMembership];
                }
                return [];
            }
        );

        $memberRole = $this->createRole('MEMBER');
        $chatRoleRepo = $this->createStub(ChatRoleRepository::class);
        $chatRoleRepo->method('findBy')->willReturn([$memberRole]);

        $orgMember = new OrganizationMember();
        $orgMember->setOrganization($org);
        $orgMember->setMember($invitedUser);
        $orgMember->setIsBlocked(false);

        $orgMemberRepo = $this->createStub(OrganizationMemberRepository::class);
        $orgMemberRepo->method('findBy')->willReturn([$orgMember]);

        $persistedEntities = [];
        $entityManager = $this->createStub(EntityManagerInterface::class);
        $entityManager->method('persist')->willReturnCallback(
            static function (object $entity) use (&$persistedEntities): void {
                if ($entity instanceof Message) {
                    (new ReflectionProperty($entity, 'id'))->setValue($entity, 501);
                    $entity->setCreatedAt(new DateTimeImmutable('2026-12-04T12:00:00Z'));
                }
                $persistedEntities[] = $entity;
            }
        );

        $objectManager = $this->createStub(ObjectManager::class);
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager);
        $persistProcessor = new PersistProcessor($managerRegistry);

        $cache = $this->createMock(\Symfony\Contracts\Cache\CacheInterface::class);
        $cache->expects(self::once())
            ->method('delete')
            ->with('user_memberships_8')
            ->willReturn(true);
        $roleCache = $this->createRoleCacheService($cache);

        $publishedCalls = [];
        $publisher = $this->createStub(MercureTopicPublisherInterface::class);
        $publisher->method('publishToChatMembers')->willReturnCallback(
            static function (Chat $publishedChat, string $topicSuffix, string $payload, array $extraUserIds = []) use (&$publishedCalls): void {
                $publishedCalls[] = [
                    'topicSuffix' => $topicSuffix,
                    'extraUserIds' => $extraUserIds,
                ];
            }
        );

        $processor = new ChatMemberInviteProcessor(
            $security,
            $entityManager,
            $chatMemberRepo,
            $chatRoleRepo,
            $orgMemberRepo,
            $persistProcessor,
            $roleCache,
            $publisher,
            $serializer
        );

        $result = $processor->process($newChatMember, new Post());

        self::assertSame($memberRole, $result->getRole());
        self::assertTrue($chat->getChatMembers()->contains($newChatMember));
        self::assertCount(2, $publishedCalls);
        self::assertSame('/chats/22', $publishedCalls[0]['topicSuffix']);
        self::assertSame('/chats', $publishedCalls[1]['topicSuffix']);
        self::assertContains(42, $publishedCalls[1]['extraUserIds']);
        self::assertContains(8, $publishedCalls[1]['extraUserIds']);
        self::assertCount(1, $persistedEntities);
        self::assertInstanceOf(Message::class, $persistedEntities[0]);
        self::assertSame($inviter, $persistedEntities[0]->getSenderUser());
        self::assertSame(Message::SYSTEM_MEMBER_JOINED, $persistedEntities[0]->getSystemType());
        self::assertSame([
            'userId' => 8,
            'username' => 'Carol Danvers',
            'email' => 'carol@example.com',
        ], $persistedEntities[0]->getSystemPayload());
    }

    public function testInviteProcessorRejectsNonGroupChats(): void
    {
        $org = $this->createOrganization(1);
        $directChat = $this->createChat(30, Chat::TYPE_DIRECT, $org);
        $inviter = $this->createUser(42, 'creator@example.com', 'Creator');
        $this->createChatMember(10, $directChat, $inviter, $this->createRole('CREATOR'));
        $invitedUser = $this->createUser(8, 'carol@example.com', 'Carol');

        $newChatMember = new ChatMember();
        $newChatMember->setChat($directChat);
        $newChatMember->setMember($invitedUser);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($inviter);

        $objectManager = $this->createStub(ObjectManager::class);
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager);

        $processor = new ChatMemberInviteProcessor(
            $security,
            $this->createStub(EntityManagerInterface::class),
            $this->createStub(ChatMemberRepository::class),
            $this->createStub(ChatRoleRepository::class),
            $this->createStub(OrganizationMemberRepository::class),
            new PersistProcessor($managerRegistry),
            $this->createRoleCacheService(),
            $this->createStub(MercureTopicPublisherInterface::class),
            $this->createStub(SerializerInterface::class)
        );

        $this->expectException(BadRequestHttpException::class);
        $processor->process($newChatMember, new Post());
    }

    public function testGroupChatCreatorCanRemoveParticipantAndNotifiesMembers(): void
    {
        self::bootKernel();
        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);
        /** @var EntityManagerInterface $realEntityManager */
        $realEntityManager = self::getContainer()->get(EntityManagerInterface::class);

        $org = $this->createOrganization(1);
        $chat = $this->createChat(22, Chat::TYPE_GROUP, $org);

        $creator = $this->createUser(42, 'creator@example.com', 'Creator');
        $creatorMembership = $this->createChatMember(10, $chat, $creator, $this->createRole('CREATOR'));

        $bob = $this->createUser(7, 'bob@example.com', 'Bob Builder');
        $bobMembership = $this->createChatMember(11, $chat, $bob, $this->createRole('MEMBER'));

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($creator);
        $security->method('isGranted')->willReturn(false);

        $chatMemberRepo = $this->createStub(ChatMemberRepository::class);
        $chatMemberRepo->method('findBy')->willReturn([$creatorMembership]);

        $compiledSqlStatements = [];
        $persistedMessages = [];
        $entityManager = $this->createMock(EntityManagerInterface::class);
        $entityManager->expects(self::atLeastOnce())
            ->method('createQuery')
            ->willReturnCallback(function (string $dql) use ($realEntityManager, &$compiledSqlStatements): Query {
                // Parse & compile DQL through the real Doctrine EntityManager to catch any DQL semantic errors
                $compiledSqlStatements[] = $realEntityManager->createQuery($dql)->getSQL();

                $query = $this->createStub(Query::class);
                $query->method('setParameter')->willReturnSelf();
                $query->method('execute')->willReturn(1);

                return $query;
            });
        $entityManager->method('persist')->willReturnCallback(
            static function (object $entity) use (&$persistedMessages): void {
                if ($entity instanceof Message) {
                    (new ReflectionProperty($entity, 'id'))->setValue($entity, 601);
                    $entity->setCreatedAt(new DateTimeImmutable('2026-12-04T12:05:00Z'));
                    $persistedMessages[] = $entity;
                }
            }
        );

        $objectManager = $this->createMock(ObjectManager::class);
        $objectManager->expects(self::once())->method('remove')->with($bobMembership);
        $objectManager->expects(self::once())->method('flush');
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager);
        $removeProcessor = new RemoveProcessor($managerRegistry);

        $cache = $this->createMock(\Symfony\Contracts\Cache\CacheInterface::class);
        $cache->expects(self::once())
            ->method('delete')
            ->with('user_memberships_7')
            ->willReturn(true);
        $roleCache = $this->createRoleCacheService($cache);

        $publishedCalls = [];
        $publisher = $this->createStub(MercureTopicPublisherInterface::class);
        $publisher->method('publishToChatMembers')->willReturnCallback(
            static function (Chat $publishedChat, string $topicSuffix, string $payload, array $extraUserIds = []) use (&$publishedCalls): void {
                $publishedCalls[] = [
                    'topicSuffix' => $topicSuffix,
                    'extraUserIds' => $extraUserIds,
                ];
            }
        );

        $processor = new ChatMemberRemoveProcessor(
            $security,
            $entityManager,
            $chatMemberRepo,
            $removeProcessor,
            $roleCache,
            $publisher,
            $serializer
        );

        $processor->process($bobMembership, new Delete());

        self::assertFalse($chat->getChatMembers()->contains($bobMembership));
        self::assertCount(2, $compiledSqlStatements);
        self::assertStringContainsString('SET sender_user_id =', $compiledSqlStatements[0]);
        self::assertStringContainsString('SET sender_id = NULL', $compiledSqlStatements[1]);
        self::assertCount(1, $persistedMessages);
        self::assertSame(Message::SYSTEM_MEMBER_REMOVED, $persistedMessages[0]->getSystemType());
        self::assertSame([
            'userId' => 7,
            'username' => 'Bob Builder',
            'email' => 'bob@example.com',
        ], $persistedMessages[0]->getSystemPayload());

        self::assertCount(2, $publishedCalls);
        self::assertSame('/chats/22', $publishedCalls[0]['topicSuffix']);
        self::assertSame('/chats', $publishedCalls[1]['topicSuffix']);
        self::assertContains(42, $publishedCalls[1]['extraUserIds']);
        self::assertContains(7, $publishedCalls[1]['extraUserIds']);
    }

    public function testRemoveProcessorForbidsNonCreatorAndCreatorSelfRemoval(): void
    {
        $org = $this->createOrganization(1);
        $chat = $this->createChat(22, Chat::TYPE_GROUP, $org);

        $creator = $this->createUser(42, 'creator@example.com', 'Creator');
        $creatorMembership = $this->createChatMember(10, $chat, $creator, $this->createRole('CREATOR'));

        $admin = $this->createUser(50, 'admin@example.com', 'Admin');
        $adminMembership = $this->createChatMember(12, $chat, $admin, $this->createRole('ADMIN'));

        $bob = $this->createUser(7, 'bob@example.com', 'Bob');
        $bobMembership = $this->createChatMember(11, $chat, $bob, $this->createRole('MEMBER'));

        $objectManager = $this->createStub(ObjectManager::class);
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager);
        $removeProcessor = new RemoveProcessor($managerRegistry);

        // 1. Non-creator (ADMIN) cannot remove a participant
        $adminSecurity = $this->createStub(Security::class);
        $adminSecurity->method('getUser')->willReturn($admin);
        $adminSecurity->method('isGranted')->willReturn(false);

        $adminRepo = $this->createStub(ChatMemberRepository::class);
        $adminRepo->method('findBy')->willReturn([$adminMembership]);

        $adminProcessor = new ChatMemberRemoveProcessor(
            $adminSecurity,
            $this->createStub(EntityManagerInterface::class),
            $adminRepo,
            $removeProcessor,
            $this->createRoleCacheService(),
            $this->createStub(MercureTopicPublisherInterface::class),
            $this->createStub(SerializerInterface::class)
        );

        try {
            $adminProcessor->process($bobMembership, new Delete());
            self::fail('Expected AccessDeniedHttpException for non-creator');
        } catch (AccessDeniedHttpException) {
            self::addToAssertionCount(1);
        }

        // 2. Creator cannot remove themselves
        $creatorSecurity = $this->createStub(Security::class);
        $creatorSecurity->method('getUser')->willReturn($creator);
        $creatorSecurity->method('isGranted')->willReturn(false);

        $creatorRepo = $this->createStub(ChatMemberRepository::class);
        $creatorRepo->method('findBy')->willReturn([$creatorMembership]);

        $creatorProcessor = new ChatMemberRemoveProcessor(
            $creatorSecurity,
            $this->createStub(EntityManagerInterface::class),
            $creatorRepo,
            $removeProcessor,
            $this->createRoleCacheService(),
            $this->createStub(MercureTopicPublisherInterface::class),
            $this->createStub(SerializerInterface::class)
        );

        $this->expectException(BadRequestHttpException::class);
        $creatorProcessor->process($creatorMembership, new Delete());
    }

    public function testMessageSerializationPreservesSenderUserAfterChatMemberRemoved(): void
    {
        self::bootKernel();
        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);

        $org = $this->createOrganization(1);
        $chat = $this->createChat(22, Chat::TYPE_GROUP, $org);
        $bob = $this->createUser(7, 'bob@example.com', 'Bob Builder');
        $bobMembership = $this->createChatMember(11, $chat, $bob, $this->createRole('MEMBER'));

        $message = new Message();
        (new ReflectionProperty($message, 'id'))->setValue($message, 901);
        $message->setChat($chat);
        $message->setSender($bobMembership);
        $message->setContent('Historical message');
        $message->setCreatedAt(new DateTimeImmutable('2026-12-04T11:00:00Z'));

        // Simulate ChatMember deletion setting sender to null
        $message->setSender(null);

        $payload = json_decode(
            $serializer->serialize($message, 'jsonld', ['groups' => ['message:read']]),
            true,
            512,
            \JSON_THROW_ON_ERROR
        );

        self::assertNull($payload['sender'] ?? null);
        self::assertArrayHasKey('senderUser', $payload);
        self::assertSame(7, $payload['senderUser']['id']);
        self::assertSame('bob@example.com', $payload['senderUser']['email']);
        self::assertSame('Bob Builder', $payload['senderUser']['username']);
    }

    public function testRemoveProcessorDetachesMessageSenderAndPreservesSenderUserInDatabase(): void
    {
        self::bootKernel();
        $container = self::getContainer();

        /** @var EntityManagerInterface $em */
        $em = $container->get(EntityManagerInterface::class);
        /** @var SerializerInterface $serializer */
        $serializer = $container->get(SerializerInterface::class);
        /** @var ManagerRegistry $managerRegistry */
        $managerRegistry = $container->get(ManagerRegistry::class);
        /** @var ChatMemberRepository $chatMemberRepo */
        $chatMemberRepo = $container->get(ChatMemberRepository::class);

        $connection = $em->getConnection();
        $connection->beginTransaction();

        try {
            $creatorRole = new ChatRole();
            $creatorRole->setValue('CREATOR');
            $memberRole = new ChatRole();
            $memberRole->setValue('MEMBER');
            $em->persist($creatorRole);
            $em->persist($memberRole);

            $creator = (new User())
                ->setEmail('tx-creator@example.com')
                ->setUsername('TxCreator')
                ->setPassword('hashed-password');
            $bob = (new User())
                ->setEmail('tx-bob@example.com')
                ->setUsername('Bob Builder')
                ->setPassword('hashed-password');
            $em->persist($creator);
            $em->persist($bob);

            $org = (new Organization())->setName('Tx Org');
            $em->persist($org);

            $chat = (new Chat())
                ->setName('Tx Group Chat')
                ->setType(Chat::TYPE_GROUP)
                ->setOrganization($org);
            $em->persist($chat);

            $creatorMembership = (new ChatMember())
                ->setChat($chat)
                ->setMember($creator)
                ->setRole($creatorRole);
            $bobMembership = (new ChatMember())
                ->setChat($chat)
                ->setMember($bob)
                ->setRole($memberRole);
            $chat->addChatMember($creatorMembership);
            $chat->addChatMember($bobMembership);
            $em->persist($creatorMembership);
            $em->persist($bobMembership);

            $legacyMessage = (new Message())
                ->setChat($chat)
                ->setSender($bobMembership)
                ->setSenderUser(null)
                ->setContent('Legacy message without senderUser populated');
            $em->persist($legacyMessage);
            $em->flush();

            $legacyMessageId = $legacyMessage->getId();
            $bobMembershipId = $bobMembership->getId();
            $bobUserId = $bob->getId();
            self::assertNotNull($legacyMessageId);
            self::assertNotNull($bobMembershipId);
            self::assertNotNull($bobUserId);

            $security = $this->createStub(Security::class);
            $security->method('getUser')->willReturn($creator);
            $security->method('isGranted')->willReturn(false);

            $publisher = $this->createStub(MercureTopicPublisherInterface::class);

            $processor = new ChatMemberRemoveProcessor(
                $security,
                $em,
                $chatMemberRepo,
                new RemoveProcessor($managerRegistry),
                $this->createRoleCacheService(),
                $publisher,
                $serializer
            );

            $processor->process($bobMembership, new Delete());

            $em->clear();

            self::assertNull($em->find(ChatMember::class, $bobMembershipId));

            $reloadedMessage = $em->find(Message::class, $legacyMessageId);
            self::assertInstanceOf(Message::class, $reloadedMessage);
            self::assertNull($reloadedMessage->getSender());
            self::assertSame($bobUserId, $reloadedMessage->getSenderUser()?->getId());
        } finally {
            if ($connection->isTransactionActive()) {
                $connection->rollBack();
            }
        }
    }

    private function createRoleCacheService(?\Symfony\Contracts\Cache\CacheInterface $cache = null): RoleCacheService
    {
        return new RoleCacheService(
            $cache ?? new ArrayAdapter(),
            $this->createStub(OrganizationMemberRepository::class),
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class)
        );
    }

    private function createOrganization(int $id): Organization
    {
        $org = new Organization();
        (new ReflectionProperty($org, 'id'))->setValue($org, $id);
        $org->setName('Org');

        return $org;
    }

    private function createChat(int $id, string $type, Organization $org): Chat
    {
        $chat = new Chat();
        (new ReflectionProperty($chat, 'id'))->setValue($chat, $id);
        $chat->setName('Chat');
        $chat->setType($type);
        $chat->setOrganization($org);

        return $chat;
    }

    private function createUser(int $id, string $email, string $username): User
    {
        $user = new User();
        (new ReflectionProperty($user, 'id'))->setValue($user, $id);
        $user->setEmail($email);
        $user->setUsername($username);

        return $user;
    }

    private function createRole(string $value): ChatRole
    {
        $role = new ChatRole();
        (new ReflectionProperty($role, 'id'))->setValue($role, match ($value) {
            'CREATOR' => 1,
            'ADMIN' => 2,
            'MODERATOR' => 3,
            default => 4,
        });
        $role->setValue($value);

        return $role;
    }

    private function createChatMember(int $id, Chat $chat, User $user, ChatRole $role): ChatMember
    {
        $cm = new ChatMember();
        (new ReflectionProperty($cm, 'id'))->setValue($cm, $id);
        $cm->setChat($chat);
        $cm->setMember($user);
        $cm->setRole($role);
        $cm->setJoinedAtValue();
        $chat->addChatMember($cm);

        return $cm;
    }
}
