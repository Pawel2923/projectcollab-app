<?php

declare(strict_types=1);

namespace App\Tests\Security;

use App\Entity\Chat;
use App\Entity\Message;
use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\OrganizationRole;
use App\Entity\User;
use App\Repository\OrganizationMemberRepository;
use App\Security\RoleHierarchy;
use App\Security\Voter\MessageVoter;
use PHPUnit\Framework\TestCase;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\VoterInterface;

final class MessageVoterTest extends TestCase
{
    public function testActiveOrgAdminAndCreatorCanDeleteMessages(): void
    {
        foreach (['CREATOR', 'ADMIN'] as $roleValue) {
            [$message, $user, $orgMember] = $this->createScenario($roleValue, false);
            $voter = $this->createVoter($orgMember);

            self::assertSame(
                VoterInterface::ACCESS_GRANTED,
                $voter->vote($this->createToken($user), $message, [MessageVoter::DELETE]),
                sprintf('Expected active org %s to be granted MESSAGE_DELETE', $roleValue)
            );
        }
    }

    public function testBlockedOrgAdminAndRegularMemberCannotDeleteMessages(): void
    {
        foreach (['CREATOR', 'ADMIN'] as $roleValue) {
            [$message, $user, $orgMember] = $this->createScenario($roleValue, true);
            $voter = $this->createVoter($orgMember);

            self::assertSame(
                VoterInterface::ACCESS_DENIED,
                $voter->vote($this->createToken($user), $message, [MessageVoter::DELETE]),
                sprintf('Expected blocked org %s to be denied MESSAGE_DELETE', $roleValue)
            );
        }

        [$message, $user, $regularMember] = $this->createScenario('MEMBER', false);
        $voter = $this->createVoter($regularMember);

        self::assertSame(
            VoterInterface::ACCESS_DENIED,
            $voter->vote($this->createToken($user), $message, [MessageVoter::DELETE])
        );
    }

    private function createVoter(?OrganizationMember $orgMember): MessageVoter
    {
        $repo = $this->createStub(OrganizationMemberRepository::class);
        $repo->method('findBy')->willReturn($orgMember !== null ? [$orgMember] : []);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturnCallback(
            static fn(string $attribute): bool => $attribute === 'CHAT_VIEW'
        );

        return new MessageVoter($repo, $security, new RoleHierarchy());
    }

    /**
     * @return array{0: Message, 1: User, 2: OrganizationMember}
     */
    private function createScenario(string $orgRoleValue, bool $isBlocked): array
    {
        $org = new Organization();
        (new ReflectionProperty($org, 'id'))->setValue($org, 1);

        $chat = new Chat();
        (new ReflectionProperty($chat, 'id'))->setValue($chat, 10);
        $chat->setOrganization($org);

        $message = new Message();
        (new ReflectionProperty($message, 'id'))->setValue($message, 100);
        $message->setChat($chat);

        $user = new User();
        (new ReflectionProperty($user, 'id'))->setValue($user, 42);
        $user->setEmail('user@example.com');

        $role = new OrganizationRole();
        $role->setValue($orgRoleValue);

        $orgMember = new OrganizationMember();
        $orgMember->setOrganization($org);
        $orgMember->setMember($user);
        $orgMember->setRole($role);
        $orgMember->setIsBlocked($isBlocked);

        return [$message, $user, $orgMember];
    }

    private function createToken(User $user): TokenInterface
    {
        $token = $this->createStub(TokenInterface::class);
        $token->method('getUser')->willReturn($user);

        return $token;
    }
}
