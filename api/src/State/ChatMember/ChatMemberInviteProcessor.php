<?php

namespace App\State\ChatMember;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Chat;
use App\Entity\ChatMember;
use App\Entity\Message;
use App\Entity\User;
use App\Exception\IncorrectProcessorDataException;
use App\Repository\ChatMemberRepository;
use App\Repository\ChatRoleRepository;
use App\Repository\OrganizationMemberRepository;
use App\Service\RoleCacheService;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Cache\InvalidArgumentException;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

readonly class ChatMemberInviteProcessor implements ProcessorInterface
{
    public function __construct(
        private Security                     $security,
        private EntityManagerInterface       $entityManager,
        private ChatMemberRepository         $chatMemberRepository,
        private ChatRoleRepository           $chatRoleRepository,
        private OrganizationMemberRepository $organizationMemberRepository,
        private PersistProcessor             $processor,
        private RoleCacheService             $roleCacheService,
        private HubInterface                 $hub,
        private SerializerInterface          $serializer
    )
    {
    }

    /**
     * @param ChatMember|object $data
     * @throws ExceptionInterface
     * @throws InvalidArgumentException
     * @throws InvalidArgumentException
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): ChatMember
    {
        if (!$data instanceof ChatMember) {
            throw new IncorrectProcessorDataException('ChatMemberInviteProcessor can only process ChatMember objects.');
        }

        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new AccessDeniedHttpException('You must be logged in to invite members.');
        }

        $chat = $data->getChat();
        if (!$chat) {
            throw new BadRequestHttpException('Chat is required.');
        }

        if ($chat->getType() !== Chat::TYPE_GROUP) {
            throw new BadRequestHttpException('Members can only be invited to group chats.');
        }

        $invitedUser = $data->getMember();
        if (!$invitedUser) {
            throw new BadRequestHttpException('Member is required.');
        }

        // Check if current user is a participant of the group chat
        $currentUserChatMembers = $this->chatMemberRepository->findBy([
            'chat' => $chat,
            'member' => $user,
        ], null, 1);
        $currentUserChatMember = $currentUserChatMembers[0] ?? null;

        if (!$currentUserChatMember) {
            throw new AccessDeniedHttpException('You are not a member of this chat.');
        }

        $currentUserRole = $currentUserChatMember->getRole();
        $allowedRoles = ['CREATOR', 'ADMIN', 'MODERATOR', 'MEMBER'];

        if (!$currentUserRole || !in_array($currentUserRole->getValue(), $allowedRoles, true)) {
            throw new AccessDeniedHttpException('You do not have permission to invite members to this chat.');
        }

        // Check if invited user is already a member
        $existingMembers = $this->chatMemberRepository->findBy([
            'chat' => $chat,
            'member' => $invitedUser,
        ], null, 1);
        $existingMember = $existingMembers[0] ?? null;

        if ($existingMember) {
            throw new BadRequestHttpException('User is already a member of this chat.');
        }

        // Check if invited user is an active member of the organization
        $organization = $chat->getOrganization();
        $isOrgMembers = $this->organizationMemberRepository->findBy([
            'organization' => $organization,
            'member' => $invitedUser
        ], null, 1);
        $isOrgMember = $isOrgMembers[0] ?? null;

        if (!$isOrgMember || $isOrgMember->isBlocked()) {
            throw new BadRequestHttpException('User is not a member of this organization.');
        }

        // Set MEMBER role for the invited user
        $memberRoles = $this->chatRoleRepository->findBy(['value' => 'MEMBER'], null, 1);
        $memberRole = $memberRoles[0] ?? null;
        if (!$memberRole) {
            throw new BadRequestHttpException('Member role not found.');
        }

        $data->setRole($memberRole);
        $chat->addChatMember($data);
        $result = $this->processor->process($data, $operation, $uriVariables, $context);
        $systemMessage = $this->createSystemMessage($chat, $currentUserChatMember, $invitedUser);

        // Invalidate memberships cache for the invited user to reflect new chat membership
        if ($invitedUser->getId() !== null) {
            $this->roleCacheService->invalidateAllUserMemberships($invitedUser->getId());
        }

        $this->publishMessageUpdate($systemMessage);
        $this->publishChatUpdates($chat, $invitedUser);

        return $result;
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishChatUpdates(Chat $chat, User $invitedUser): void
    {
        $json = $this->serializer->serialize($chat, 'jsonld', ['groups' => ['chat:read']]);
        $notifiedUserIds = [];

        foreach ($chat->getChatMembers() as $chatMember) {
            $memberId = $chatMember->getMember()?->getId();
            if ($memberId === null || isset($notifiedUserIds[$memberId])) {
                continue;
            }
            $notifiedUserIds[$memberId] = true;

            $this->hub->publish(new Update(
                sprintf('/users/%d/chats', $memberId),
                $json,
                true
            ));
        }

        $invitedUserId = $invitedUser->getId();
        if ($invitedUserId !== null && !isset($notifiedUserIds[$invitedUserId])) {
            $this->hub->publish(new Update(
                sprintf('/users/%d/chats', $invitedUserId),
                $json,
                true
            ));
        }
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMessageUpdate(Message $message): void
    {
        $chatId = $message->getChat()?->getId();
        if ($chatId === null) {
            return;
        }

        $json = $this->serializer->serialize($message, 'jsonld', ['groups' => ['message:read']]);
        $this->hub->publish(new Update(
            sprintf('/chats/%d', $chatId),
            $json,
            true
        ));
    }

    private function createSystemMessage(Chat $chat, ChatMember $inviter, User $invitedUser): Message
    {
        $displayName = $invitedUser->getUsername() ?? $invitedUser->getEmail();
        $messageContent = "@$displayName joined the chat";

        $systemMessage = new Message();
        $systemMessage->setChat($chat);
        $systemMessage->setSender($inviter);
        $systemMessage->setContent($messageContent);
        $systemMessage->setSystemType(Message::SYSTEM_MEMBER_JOINED);
        $systemMessage->setSystemPayload([
            'userId' => $invitedUser->getId(),
            'username' => $invitedUser->getUsername(),
            'email' => $invitedUser->getEmail(),
        ]);

        $this->entityManager->persist($systemMessage);
        $this->entityManager->flush();

        return $systemMessage;
    }
}
