<?php

namespace App\State\Chat;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Chat;
use App\Entity\ChatMember;
use App\Entity\User;
use App\Exception\IncorrectProcessorDataException;
use App\Repository\ChatRoleRepository;
use App\Repository\OrganizationMemberRepository;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\RoleCacheService;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Cache\InvalidArgumentException;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

readonly class ChatCreateProcessor implements ProcessorInterface
{
    public function __construct(
        private Security                       $security,
        private EntityManagerInterface         $entityManager,
        private ChatRoleRepository             $chatRoleRepository,
        private OrganizationMemberRepository   $organizationMemberRepository,
        private PersistProcessor               $persistProcessor,
        private RoleCacheService               $roleCacheService,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface            $serializer
    )
    {
    }

    /**
     * @param Chat|object $data
     * @throws ExceptionInterface
     * @throws InvalidArgumentException
     * @throws InvalidArgumentException
     * @throws InvalidArgumentException
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Chat
    {
        if (!$data instanceof Chat) {
            throw new IncorrectProcessorDataException('ChatCreateProcessor can only process Chat objects.');
        }

        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new AccessDeniedHttpException('You must be logged in to create a chat.');
        }

        $organization = $data->getOrganization();
        if (!$organization) {
            throw new BadRequestHttpException('Organization is required.');
        }

        $orgMember = $this->organizationMemberRepository->findOneBy([
            'organization' => $organization,
            'member' => $user
        ]);

        if (!$orgMember || $orgMember->isBlocked()) {
            throw new AccessDeniedHttpException('You are not an active member of this organization.');
        }

        $this->assertScopedRelationsBelongToOrganization($data, $organization->getId());

        $ownerRole = $this->chatRoleRepository->findOneBy(['value' => 'CREATOR']);
        if (!$ownerRole) {
            throw new BadRequestHttpException('Owner role not found.');
        }

        $chatMember = new ChatMember();
        $chatMember->setChat($data);
        $chatMember->setMember($user);
        $chatMember->setRole($ownerRole);

        $this->entityManager->persist($chatMember);
        $data->addChatMember($chatMember);

        if (!empty($data->initialMembers)) {
            $this->handleInitialMembers($data, $user);
        }

        $result = $this->persistProcessor->process($data, $operation, $uriVariables, $context);

        // Invalidate memberships cache for creator and any initial members added
        $this->roleCacheService->invalidateAllUserMemberships($user->getId());
        foreach ($data->getChatMembers() as $cm) {
            if ($cm->getMember() && $cm->getMember()->getId() !== $user->getId()) {
                $this->roleCacheService->invalidateAllUserMemberships($cm->getMember()->getId());
            }
        }

        $this->publishMercureUpdates($result);

        return $result;
    }


    private function handleInitialMembers(Chat $chat, User $user): void
    {
        $memberRole = $this->chatRoleRepository->findOneBy(['value' => 'MEMBER']);
        foreach ($chat->getInitialMembers() as $initialMemberEmail) {
            if ($initialMemberEmail === $user->getEmail()) {
                continue;
            }

            $memberUser = $this->entityManager
                ->getRepository(User::class)
                ->findOneBy(['email' => $initialMemberEmail]);

            if (!$memberUser) {
                continue;
            }

            $isOrgMember = $this->organizationMemberRepository->findOneBy([
                'organization' => $chat->getOrganization(),
                'member' => $memberUser
            ]);

            if ($isOrgMember && !$isOrgMember->isBlocked()) {
                $newMember = new ChatMember();
                $newMember->setChat($chat);
                $newMember->setMember($memberUser);
                $newMember->setRole($memberRole);

                $this->entityManager->persist($newMember);
                $chat->addChatMember($newMember);
            }
        }
    }

    private function assertScopedRelationsBelongToOrganization(Chat $chat, ?int $organizationId): void
    {
        if ($organizationId === null) {
            return;
        }

        $project = $chat->getProject();
        if ($project !== null) {
            if ($project->getOrganization()?->getId() !== $organizationId) {
                throw new UnprocessableEntityHttpException('Project must belong to the chat organization.');
            }
            if (!$this->security->isGranted('PROJECT_VIEW', $project)) {
                throw new AccessDeniedHttpException('You do not have access to this project.');
            }
        }

        $issue = $chat->getIssue();
        if ($issue !== null) {
            $issueProject = $issue->getProject();
            if ($issueProject?->getOrganization()?->getId() !== $organizationId) {
                throw new UnprocessableEntityHttpException('Issue must belong to the chat organization.');
            }
            if ($project !== null && $issueProject->getId() !== $project->getId()) {
                throw new UnprocessableEntityHttpException('Issue must belong to the selected project.');
            }
            if (!$this->security->isGranted('ISSUE_VIEW', $issue)) {
                throw new AccessDeniedHttpException('You do not have access to this issue.');
            }
        }

        $sprint = $chat->getSprint();
        if ($sprint !== null) {
            $sprintProject = $sprint->getProject();
            if ($sprintProject?->getOrganization()?->getId() !== $organizationId) {
                throw new UnprocessableEntityHttpException('Sprint must belong to the chat organization.');
            }
            if ($project !== null && $sprintProject->getId() !== $project->getId()) {
                throw new UnprocessableEntityHttpException('Sprint must belong to the selected project.');
            }
            if (!$this->security->isGranted('SPRINT_VIEW', $sprint)) {
                throw new AccessDeniedHttpException('You do not have access to this sprint.');
            }
        }
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMercureUpdates(Chat $chat): void
    {
        $recipientIds = [];
        foreach ($chat->getChatMembers() as $chatMember) {
            $memberId = $chatMember->getMember()?->getId();
            if ($memberId !== null) {
                $recipientIds[] = $memberId;
            }
        }

        if ($recipientIds === []) {
            return;
        }

        $json = $this->serializer->serialize($chat, 'jsonld', ['groups' => ['chat:read']]);

        $this->mercurePublisher->publishToUsers($recipientIds, '/chats', $json);
    }
}
