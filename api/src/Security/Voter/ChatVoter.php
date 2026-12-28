<?php

namespace App\Security\Voter;

use App\Entity\Chat;
use App\Entity\OrganizationMember;
use App\Entity\User;
use App\Security\AssociationChecker\ChatAssociationChecker;
use App\Security\RoleHierarchy;
use Psr\Cache\InvalidArgumentException;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

final class ChatVoter extends Voter
{
    public const string INVITE = 'CHAT_INVITE';
    public const string REMOVE_MEMBER = 'CHAT_REMOVE_MEMBER';
    public const string EDIT = 'CHAT_EDIT';
    public const string DELETE = 'CHAT_DELETE';
    public const string VIEW = 'CHAT_VIEW';

    public function __construct(
        private readonly ChatAssociationChecker $chatAssociationChecker,
        private readonly RoleHierarchy          $roleHierarchy,
        private readonly LoggerInterface        $logger,
        private readonly Security               $security
    )
    {
    }

    protected function supports(string $attribute, mixed $subject): bool
    {
        return in_array($attribute, [self::INVITE, self::REMOVE_MEMBER, self::EDIT, self::DELETE, self::VIEW], true)
            && $subject instanceof Chat;
    }

    /**
     * @throws InvalidArgumentException
     */
    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token): bool
    {
        $user = $token->getUser();

        if (!$user instanceof User) {
            return false;
        }

        /** @var Chat $chat */
        $chat = $subject;

        if (
            in_array($attribute, [self::INVITE, self::REMOVE_MEMBER], true)
            && $chat->getType() !== Chat::TYPE_GROUP
        ) {
            return false;
        }

        if ($this->security->isGranted('ROLE_ADMIN')) {
            $this->logger->info('ChatVoter: Granted access via ROLE_ADMIN');
            return true;
        }

        if ($this->isBlockedInOrganization($user, $chat)) {
            $this->logger->info('ChatVoter: Denied access because user is blocked in organization', [
                'userId' => $user->getId(),
                'chatId' => $chat->getId(),
                'attribute' => $attribute,
            ]);
            return false;
        }

        // Check if user is a member of the chat
        if (!$this->chatAssociationChecker->isMemberOf($user, $chat)) {
            $this->logger->info('ChatVoter: User is not a chat member', [
                'userId' => $user->getId(),
                'chatId' => $chat->getId(),
                'attribute' => $attribute,
            ]);
            return false;
        }

        // VIEW access is granted if the user is a member of the chat
        if ($attribute === self::VIEW) {
            return true;
        }

        // Get user's role in the chat
        $roleObject = $this->chatAssociationChecker->getRoleFromEntity($user->getId(), $chat);
        $userRole = $roleObject?->getValue();

        if (!$userRole) {
            $this->logger->warning('ChatVoter: User has no role in chat', [
                'userId' => $user->getId(),
                'chatId' => $chat->getId(),
            ]);
            return false;
        }

        $this->logger->debug('ChatVoter: Checking permission', [
            'attribute' => $attribute,
            'userRole' => $userRole,
            'chatId' => $chat->getId(),
        ]);

        return match ($attribute) {
            self::INVITE => $this->canInvite($chat, $userRole),
            self::REMOVE_MEMBER => $this->canRemoveMember($chat, $userRole),
            self::EDIT => $this->canEdit($chat, $userRole),
            self::DELETE => $this->canDelete($chat, $userRole),
            default => false,
        };
    }

    private function isBlockedInOrganization(User $user, Chat $chat): bool
    {
        $organization = $chat->getOrganization();
        if ($organization === null) {
            return false;
        }

        $organizationMember = $organization->getOrganizationMembers()
            ->filter(fn(OrganizationMember $member) => $member->getMember()?->getId() === $user->getId())
            ->first();

        return $organizationMember instanceof OrganizationMember && $organizationMember->isBlocked();
    }

    private function canInvite(Chat $chat, string $userRole): bool
    {
        // Any participant of a group chat can invite organization members
        return $chat->getType() === Chat::TYPE_GROUP
            && $this->roleHierarchy->hasPermission($userRole, 'MEMBER');
    }

    private function canRemoveMember(Chat $chat, string $userRole): bool
    {
        // Only the group chat CREATOR can remove participants
        return $chat->getType() === Chat::TYPE_GROUP
            && $userRole === 'CREATOR';
    }

    private function canEdit(Chat $chat, string $userRole): bool
    {
        // Only group chats can be edited by ADMIN or CREATOR
        return $chat->getType() === Chat::TYPE_GROUP
            && (
                $this->roleHierarchy->hasPermission($userRole, 'ADMIN')
                || $this->roleHierarchy->hasPermission($userRole, 'CREATOR')
            );
    }

    private function canDelete(Chat $chat, string $userRole): bool
    {
        // Only group chats can be deleted by CREATOR
        return $chat->getType() === Chat::TYPE_GROUP
            && $userRole === 'CREATOR';
    }
}
