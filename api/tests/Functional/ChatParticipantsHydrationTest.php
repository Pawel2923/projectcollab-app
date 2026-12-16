<?php

declare(strict_types=1);

namespace App\Tests\Functional;

use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Resource\Factory\ResourceMetadataCollectionFactoryInterface;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Chat;
use App\Entity\ChatMember;
use App\Entity\ChatRole;
use App\Entity\Organization;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Security\Core\Authentication\Token\Storage\TokenStorageInterface;
use Symfony\Component\Security\Core\Authentication\Token\UsernamePasswordToken;
use Symfony\Component\Serializer\SerializerInterface;

final class ChatParticipantsHydrationTest extends KernelTestCase
{
    public function testChatCollectionAndItemEndpointsHydrateAllParticipantsForNonAdminUser(): void
    {
        self::bootKernel();
        $container = self::getContainer();
        $hubStub = $this->createStub(HubInterface::class);
        $hubStub->method('publish')->willReturn('urn:uuid:test');
        $container->set(HubInterface::class, $hubStub);

        /** @var EntityManagerInterface $em */
        $em = $container->get(EntityManagerInterface::class);
        /** @var SerializerInterface $serializer */
        $serializer = $container->get(SerializerInterface::class);
        /** @var TokenStorageInterface $tokenStorage */
        $tokenStorage = $container->get(TokenStorageInterface::class);
        /** @var ResourceMetadataCollectionFactoryInterface $metadataFactory */
        $metadataFactory = $container->get('api_platform.metadata.resource.metadata_collection_factory');
        /** @var ProviderInterface<object> $collectionProvider */
        $collectionProvider = $container->get('api_platform.doctrine.orm.state.collection_provider');
        /** @var ProviderInterface<object> $itemProvider */
        $itemProvider = $container->get('api_platform.doctrine.orm.state.item_provider');

        $connection = $em->getConnection();
        $connection->beginTransaction();

        try {
            $creatorRole = (new ChatRole())->setValue('CREATOR');
            $memberRole = (new ChatRole())->setValue('MEMBER');
            $em->persist($creatorRole);
            $em->persist($memberRole);

            $alice = (new User())
                ->setEmail('hydration-alice@example.com')
                ->setUsername('Alice')
                ->setRoles(['ROLE_USER'])
                ->setPassword('hashed-password');
            $bob = (new User())
                ->setEmail('hydration-bob@example.com')
                ->setUsername('Bob')
                ->setRoles(['ROLE_USER'])
                ->setPassword('hashed-password');
            $carol = (new User())
                ->setEmail('hydration-carol@example.com')
                ->setUsername('Carol')
                ->setRoles(['ROLE_USER'])
                ->setPassword('hashed-password');
            $em->persist($alice);
            $em->persist($bob);
            $em->persist($carol);

            $org = (new Organization())->setName('Hydration Test Org');
            $em->persist($org);

            // Group chat with Alice (CREATOR) and Bob (MEMBER)
            $sharedGroupChat = (new Chat())
                ->setName('Shared Group')
                ->setType(Chat::TYPE_GROUP)
                ->setOrganization($org);
            $em->persist($sharedGroupChat);

            $aliceMembership = (new ChatMember())
                ->setChat($sharedGroupChat)
                ->setMember($alice)
                ->setRole($creatorRole);
            $bobMembership = (new ChatMember())
                ->setChat($sharedGroupChat)
                ->setMember($bob)
                ->setRole($memberRole);
            $sharedGroupChat->addChatMember($aliceMembership);
            $sharedGroupChat->addChatMember($bobMembership);
            $em->persist($aliceMembership);
            $em->persist($bobMembership);

            // Private group chat between Bob and Carol (Alice is NOT a member)
            $otherGroupChat = (new Chat())
                ->setName('Private Bob Carol')
                ->setType(Chat::TYPE_GROUP)
                ->setOrganization($org);
            $em->persist($otherGroupChat);

            $bobOtherMembership = (new ChatMember())
                ->setChat($otherGroupChat)
                ->setMember($bob)
                ->setRole($creatorRole);
            $carolOtherMembership = (new ChatMember())
                ->setChat($otherGroupChat)
                ->setMember($carol)
                ->setRole($memberRole);
            $otherGroupChat->addChatMember($bobOtherMembership);
            $otherGroupChat->addChatMember($carolOtherMembership);
            $em->persist($bobOtherMembership);
            $em->persist($carolOtherMembership);

            $em->flush();

            $orgId = $org->getId();
            $aliceId = $alice->getId();
            $bobId = $bob->getId();
            $sharedChatId = $sharedGroupChat->getId();
            self::assertNotNull($orgId);
            self::assertNotNull($aliceId);
            self::assertNotNull($bobId);
            self::assertNotNull($sharedChatId);

            // Clear identity map to simulate a fresh HTTP request after browser refresh
            $em->clear();

            $reloadedAlice = $em->find(User::class, $aliceId);
            self::assertInstanceOf(User::class, $reloadedAlice);
            $tokenStorage->setToken(new UsernamePasswordToken($reloadedAlice, 'api', $reloadedAlice->getRoles()));

            $resourceCollection = $metadataFactory->create(Chat::class);
            $getOperation = null;
            $getCollectionOperation = null;
            foreach ($resourceCollection as $resourceMetadata) {
                foreach ($resourceMetadata->getOperations() ?? [] as $op) {
                    if ($op instanceof Get && $getOperation === null) {
                        $getOperation = $op;
                    }
                    if ($op instanceof GetCollection && $getCollectionOperation === null) {
                        $getCollectionOperation = $op;
                    }
                }
            }

            self::assertInstanceOf(Get::class, $getOperation);
            self::assertInstanceOf(GetCollection::class, $getCollectionOperation);

            // 1. Test GET /core-api/chats?organizationId=...&chatMembers.member=...&pagination=false
            $collectionResult = $collectionProvider->provide($getCollectionOperation->withPaginationEnabled(false), [], [
                'filters' => [
                    'organizationId' => (string) $orgId,
                    'chatMembers.member' => (string) $aliceId,
                    'pagination' => 'false',
                ],
            ]);

            $collectionChats = is_array($collectionResult) ? $collectionResult : iterator_to_array($collectionResult);
            self::assertCount(1, $collectionChats, 'Alice should only see chats she participates in.');

            $collectionPayload = json_decode(
                $serializer->serialize($collectionChats[0], 'jsonld', ['groups' => ['chat:read']]),
                true,
                512,
                \JSON_THROW_ON_ERROR
            );
            $collectionMemberIds = array_map(
                static fn (array $cm): int => (int) $cm['member']['id'],
                $collectionPayload['chatMembers']
            );
            sort($collectionMemberIds);
            $expectedMemberIds = [$aliceId, $bobId];
            sort($expectedMemberIds);

            self::assertSame(
                $expectedMemberIds,
                $collectionMemberIds,
                'GetCollection with chatMembers.member filter must hydrate ALL chat participants, not only the current user.'
            );

            // 2. Clear identity map again and test GET /core-api/chats/{id}
            $em->clear();
            $reloadedAlice2 = $em->find(User::class, $aliceId);
            self::assertInstanceOf(User::class, $reloadedAlice2);
            $tokenStorage->setToken(new UsernamePasswordToken($reloadedAlice2, 'api', $reloadedAlice2->getRoles()));

            $itemResult = $itemProvider->provide($getOperation, ['id' => $sharedChatId]);
            self::assertInstanceOf(Chat::class, $itemResult);

            $itemPayload = json_decode(
                $serializer->serialize($itemResult, 'jsonld', ['groups' => ['chat:read']]),
                true,
                512,
                \JSON_THROW_ON_ERROR
            );
            $itemMemberIds = array_map(
                static fn (array $cm): int => (int) $cm['member']['id'],
                $itemPayload['chatMembers']
            );
            sort($itemMemberIds);

            self::assertSame(
                $expectedMemberIds,
                $itemMemberIds,
                'Get item endpoint must hydrate ALL chat participants, not only the current user.'
            );
        } finally {
            $tokenStorage->setToken(null);
            if ($connection->isTransactionActive()) {
                $connection->rollBack();
            }
        }
    }
}
