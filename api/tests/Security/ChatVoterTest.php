<?php

declare(strict_types=1);

namespace App\Tests\Security;

use App\Entity\Chat;
use App\Entity\ChatMember;
use App\Entity\ChatRole;
use App\Entity\User;
use App\Repository\ChatMemberRepository;
use App\Repository\ChatRoleRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\ProjectMemberRepository;
use App\Security\AssociationChecker\ChatAssociationChecker;
use App\Security\RoleHierarchy;
use App\Security\Voter\ChatVoter;
use App\Service\RoleCacheService;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\VoterInterface;

final class ChatVoterTest extends TestCase
{
    public function testAnyGroupChatParticipantCanInviteMembers(): void
    {
        $voter = $this->createVoter();

        foreach (['CREATOR', 'ADMIN', 'MODERATOR', 'MEMBER'] as $roleValue) {
            [$chat, $user] = $this->createChatWithMemberRole(Chat::TYPE_GROUP, $roleValue);
            $token = $this->createToken($user);

            self::assertSame(
                VoterInterface::ACCESS_GRANTED,
                $voter->vote($token, $chat, [ChatVoter::INVITE]),
                sprintf('Expected group chat %s to be granted CHAT_INVITE', $roleValue)
            );
        }
    }

    public function testNonMembersAndNonGroupChatsCannotInviteMembers(): void
    {
        $voter = $this->createVoter();

        foreach ([Chat::TYPE_GENERAL, Chat::TYPE_DIRECT] as $type) {
            [$chat, $user] = $this->createChatWithMemberRole($type, 'CREATOR');
            $token = $this->createToken($user);

            self::assertSame(
                VoterInterface::ACCESS_DENIED,
                $voter->vote($token, $chat, [ChatVoter::INVITE]),
                sprintf('Expected %s chat to deny CHAT_INVITE even for CREATOR', $type)
            );
        }

        [$groupChat] = $this->createChatWithMemberRole(Chat::TYPE_GROUP, 'CREATOR');
        $outsider = $this->createUser(999, 'outsider@example.com');
        self::assertSame(
            VoterInterface::ACCESS_DENIED,
            $voter->vote($this->createToken($outsider), $groupChat, [ChatVoter::INVITE])
        );
    }

    public function testOnlyGroupChatCreatorCanRemoveMembers(): void
    {
        $voter = $this->createVoter();

        [$creatorChat, $creator] = $this->createChatWithMemberRole(Chat::TYPE_GROUP, 'CREATOR');
        self::assertSame(
            VoterInterface::ACCESS_GRANTED,
            $voter->vote($this->createToken($creator), $creatorChat, [ChatVoter::REMOVE_MEMBER])
        );

        foreach (['ADMIN', 'MODERATOR', 'MEMBER'] as $roleValue) {
            [$chat, $user] = $this->createChatWithMemberRole(Chat::TYPE_GROUP, $roleValue);
            self::assertSame(
                VoterInterface::ACCESS_DENIED,
                $voter->vote($this->createToken($user), $chat, [ChatVoter::REMOVE_MEMBER]),
                sprintf('Expected group chat %s to be denied CHAT_REMOVE_MEMBER', $roleValue)
            );
        }

        foreach ([Chat::TYPE_GENERAL, Chat::TYPE_DIRECT] as $type) {
            [$chat, $user] = $this->createChatWithMemberRole($type, 'CREATOR');
            self::assertSame(
                VoterInterface::ACCESS_DENIED,
                $voter->vote($this->createToken($user), $chat, [ChatVoter::REMOVE_MEMBER]),
                sprintf('Expected %s chat to deny CHAT_REMOVE_MEMBER even for CREATOR', $type)
            );
        }
    }

    public function testChatEditAndDeleteAreRestrictedToGroupChats(): void
    {
        $voter = $this->createVoter();

        foreach (['CREATOR', 'ADMIN'] as $roleValue) {
            [$chat, $user] = $this->createChatWithMemberRole(Chat::TYPE_GROUP, $roleValue);
            self::assertSame(
                VoterInterface::ACCESS_GRANTED,
                $voter->vote($this->createToken($user), $chat, [ChatVoter::EDIT]),
                sprintf('Expected group chat %s to be granted CHAT_EDIT', $roleValue)
            );
        }

        foreach (['MODERATOR', 'MEMBER'] as $roleValue) {
            [$chat, $user] = $this->createChatWithMemberRole(Chat::TYPE_GROUP, $roleValue);
            self::assertSame(
                VoterInterface::ACCESS_DENIED,
                $voter->vote($this->createToken($user), $chat, [ChatVoter::EDIT]),
                sprintf('Expected group chat %s to be denied CHAT_EDIT', $roleValue)
            );
        }

        [$groupChatCreator, $creator] = $this->createChatWithMemberRole(Chat::TYPE_GROUP, 'CREATOR');
        self::assertSame(
            VoterInterface::ACCESS_GRANTED,
            $voter->vote($this->createToken($creator), $groupChatCreator, [ChatVoter::DELETE])
        );

        [$groupChatAdmin, $admin] = $this->createChatWithMemberRole(Chat::TYPE_GROUP, 'ADMIN');
        self::assertSame(
            VoterInterface::ACCESS_DENIED,
            $voter->vote($this->createToken($admin), $groupChatAdmin, [ChatVoter::DELETE])
        );

        foreach ([Chat::TYPE_GENERAL, Chat::TYPE_DIRECT] as $type) {
            [$chat, $user] = $this->createChatWithMemberRole($type, 'CREATOR');
            self::assertSame(
                VoterInterface::ACCESS_DENIED,
                $voter->vote($this->createToken($user), $chat, [ChatVoter::EDIT]),
                sprintf('Expected %s chat to deny CHAT_EDIT even for CREATOR', $type)
            );
            self::assertSame(
                VoterInterface::ACCESS_DENIED,
                $voter->vote($this->createToken($user), $chat, [ChatVoter::DELETE]),
                sprintf('Expected %s chat to deny CHAT_DELETE even for CREATOR', $type)
            );
        }
    }

    private function createVoter(): ChatVoter
    {
        $chatRoleRepository = $this->createStub(ChatRoleRepository::class);
        $cache = $this->createStub(\Symfony\Contracts\Cache\CacheInterface::class);
        $cache->method('get')->willReturn([
            'organizations' => [],
            'projects' => [],
            'chats' => [],
        ]);
        $roleCacheService = new RoleCacheService(
            $cache,
            $this->createStub(OrganizationMemberRepository::class),
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class)
        );

        $associationChecker = new ChatAssociationChecker(
            $chatRoleRepository,
            $roleCacheService,
            new NullLogger()
        );

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(false);

        return new ChatVoter(
            $associationChecker,
            new RoleHierarchy(),
            new NullLogger(),
            $security
        );
    }

    /**
     * @return array{0: Chat, 1: User}
     */
    private function createChatWithMemberRole(string $type, string $roleValue): array
    {
        $chat = new Chat();
        (new ReflectionProperty($chat, 'id'))->setValue($chat, 15);
        $chat->setName('Team Chat');
        $chat->setType($type);

        $user = $this->createUser(42, 'member@example.com');

        $role = new ChatRole();
        $role->setValue($roleValue);

        $membership = new ChatMember();
        (new ReflectionProperty($membership, 'id'))->setValue($membership, 100);
        $membership->setMember($user);
        $membership->setRole($role);
        $chat->addChatMember($membership);

        return [$chat, $user];
    }

    private function createUser(int $id, string $email): User
    {
        $user = new User();
        (new ReflectionProperty($user, 'id'))->setValue($user, $id);
        $user->setEmail($email);

        return $user;
    }

    private function createToken(User $user): TokenInterface
    {
        $token = $this->createStub(TokenInterface::class);
        $token->method('getUser')->willReturn($user);

        return $token;
    }
}
