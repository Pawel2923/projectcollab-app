<?php

namespace App\State\ChatMember;

use ApiPlatform\Doctrine\Common\State\RemoveProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Chat;
use App\Entity\ChatMember;
use App\Entity\Message;
use App\Entity\User;
use App\Exception\IncorrectProcessorDataException;
use App\Repository\ChatMemberRepository;
use App\Service\RoleCacheService;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Cache\InvalidArgumentException;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

readonly class ChatMemberRemoveProcessor implements ProcessorInterface
{
    public function __construct(
        private Security               $security,
        private EntityManagerInterface $entityManager,
        private ChatMemberRepository   $chatMemberRepository,
        #[Autowire(service: 'api_platform.doctrine.orm.state.remove_processor')]
        private RemoveProcessor        $removeProcessor,
        private RoleCacheService       $roleCacheService,
        private HubInterface           $hub,
        private SerializerInterface    $serializer,
    )
    {
    }

    /**
     * @param ChatMember|object $data
     * @throws ExceptionInterface
     * @throws InvalidArgumentException
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): void
    {
        if (!$data instanceof ChatMember) {
            throw new IncorrectProcessorDataException('ChatMemberRemoveProcessor can only process ChatMember objects.');
        }

        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new AccessDeniedHttpException('You must be logged in to remove participants.');
        }

        $chat = $data->getChat();
        if (!$chat) {
            throw new BadRequestHttpException('Chat is required.');
        }

        if ($chat->getType() !== Chat::TYPE_GROUP) {
            throw new BadRequestHttpException('Participants can only be removed from group chats.');
        }

        $currentUserChatMembers = $this->chatMemberRepository->findBy([
            'chat' => $chat,
            'member' => $user,
        ], null, 1);
        $currentUserChatMember = $currentUserChatMembers[0] ?? null;

        $isSystemAdmin = $this->security->isGranted('ROLE_ADMIN');
        $isCreator = $currentUserChatMember?->getRole()?->getValue() === 'CREATOR';

        if (!$isSystemAdmin && !$isCreator) {
            throw new AccessDeniedHttpException('Only the group chat creator can remove participants.');
        }

        $removedUser = $data->getMember();
        if (
            $data->getRole()?->getValue() === 'CREATOR'
            || ($removedUser !== null && $user->getId() !== null && $removedUser->getId() === $user->getId())
        ) {
            throw new BadRequestHttpException('Group chat creator cannot be removed from the chat.');
        }

        $removedUserId = $removedUser?->getId();

        // Preserve historical message authorship while detaching the removed ChatMember FK
        if ($removedUser !== null) {
            $this->entityManager
                ->createQuery(
                    'UPDATE App\Entity\Message m SET m.senderUser = :removedUser WHERE m.sender = :chatMember AND m.senderUser IS NULL'
                )
                ->setParameter('removedUser', $removedUser)
                ->setParameter('chatMember', $data)
                ->execute();
        }

        $this->entityManager
            ->createQuery(
                'UPDATE App\Entity\Message m SET m.sender = NULL WHERE m.sender = :chatMember'
            )
            ->setParameter('chatMember', $data)
            ->execute();

        $identityMap = $this->entityManager->getUnitOfWork()->getIdentityMap();
        foreach ($identityMap[Message::class] ?? [] as $managedMessage) {
            if ($managedMessage instanceof Message && $managedMessage->getSender() === $data) {
                if ($managedMessage->getSenderUser() === null && $removedUser !== null) {
                    $managedMessage->setSenderUser($removedUser);
                }
                $managedMessage->setSender(null);
            }
        }

        $systemMessage = null;
        if ($currentUserChatMember !== null && $removedUser !== null) {
            $systemMessage = $this->prepareSystemMessage($chat, $currentUserChatMember, $removedUser);
        }

        $chat->removeChatMember($data);
        $this->removeProcessor->process($data, $operation, $uriVariables, $context);

        if ($systemMessage !== null) {
            $this->publishMessageUpdate($systemMessage);
        }

        if ($removedUserId !== null) {
            $this->roleCacheService->invalidateAllUserMemberships($removedUserId);
        }

        $this->publishChatUpdates($chat, $removedUserId);
    }

    private function prepareSystemMessage(Chat $chat, ChatMember $remover, User $removedUser): Message
    {
        $displayName = $removedUser->getUsername() ?? $removedUser->getEmail();
        $messageContent = "@$displayName was removed from the chat";

        $systemMessage = new Message();
        $systemMessage->setChat($chat);
        $systemMessage->setSender($remover);
        $systemMessage->setContent($messageContent);
        $systemMessage->setSystemType(Message::SYSTEM_MEMBER_REMOVED);
        $systemMessage->setSystemPayload([
            'userId' => $removedUser->getId(),
            'username' => $removedUser->getUsername(),
            'email' => $removedUser->getEmail(),
        ]);

        $this->entityManager->persist($systemMessage);

        return $systemMessage;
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

    /**
     * @throws ExceptionInterface
     */
    private function publishChatUpdates(Chat $chat, ?int $removedUserId): void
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

        if ($removedUserId !== null && !isset($notifiedUserIds[$removedUserId])) {
            $this->hub->publish(new Update(
                sprintf('/users/%d/chats', $removedUserId),
                $json,
                true
            ));
        }
    }
}
