<?php

namespace App\State\Message;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Message;
use App\Entity\User;
use App\Exception\IncorrectProcessorDataException;
use App\Repository\ChatMemberRepository;
use App\Service\Mercure\MercureTopicPublisherInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

readonly class MessageCreateProcessor implements ProcessorInterface
{
    public function __construct(
        private Security                       $security,
        private ChatMemberRepository           $chatMemberRepository,
        private PersistProcessor               $processor,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface            $serializer
    )
    {
    }

    /**
     * @param Message|object $data
     * @param Operation $operation
     * @param array $uriVariables
     * @param array $context
     * @return Message
     * @throws ExceptionInterface
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Message
    {
        if (!$data instanceof Message) {
            throw new IncorrectProcessorDataException('MessageCreateProcessor can only process Message objects.');
        }

        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new AccessDeniedHttpException('You must be logged in to send a message.');
        }

        $chat = $data->getChat();
        if (!$chat) {
            throw new IncorrectProcessorDataException('Message must belong to a chat.');
        }

        $chatMembers = $this->chatMemberRepository->findBy([
            'chat' => $chat,
            'member' => $user,
        ], null, 1);
        $chatMember = $chatMembers[0] ?? null;

        if (!$chatMember) {
            throw new AccessDeniedHttpException('You are not a member of this chat.');
        }

        $parent = $data->getParent();
        if ($parent !== null && $parent->getChat()?->getId() !== $chat->getId()) {
            throw new UnprocessableEntityHttpException('Parent message must belong to the same chat.');
        }

        $data->setSender($chatMember);

        $result = $this->processor->process($data, $operation, $uriVariables, $context);

        $this->publishMercureUpdate($result);

        return $result;
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMercureUpdate(Message $message): void
    {
        $chat = $message->getChat();
        $chatId = $chat?->getId();
        if ($chat === null || $chatId === null) {
            return;
        }

        $json = $this->serializer->serialize($message, 'jsonld', ['groups' => ['message:read']]);

        $this->mercurePublisher->publishToChatMembers(
            $chat,
            sprintf('/chats/%d', $chatId),
            $json,
        );
    }
}
