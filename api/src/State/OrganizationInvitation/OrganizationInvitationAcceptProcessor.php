<?php

namespace App\State\OrganizationInvitation;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use ApiPlatform\Validator\Exception\ValidationException;
use App\DTO\OrganizationInvitation\AcceptedOrganizationInvitationOutput;
use App\DTO\OrganizationInvitation\AcceptOrganizationInvitationInput;
use App\Entity\Chat;
use App\Entity\ChatMember;
use App\Entity\Organization;
use App\Entity\OrganizationInvitation;
use App\Entity\OrganizationMember;
use App\Entity\OrganizationRole;
use App\Entity\User;
use App\Exception\IncorrectProcessorDataException;
use App\Repository\ChatMemberRepository;
use App\Repository\ChatRepository;
use App\Repository\ChatRoleRepository;
use App\Repository\OrganizationInvitationRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\OrganizationRoleRepository;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\Organization\InvitationCodeGenerator;
use App\Service\RoleCacheService;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Cache\InvalidArgumentException;
use RuntimeException;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;
use Symfony\Component\Validator\ConstraintViolation;
use Symfony\Component\Validator\ConstraintViolationList;

/**
 * @implements ProcessorInterface<AcceptOrganizationInvitationInput, AcceptedOrganizationInvitationOutput>
 */
final readonly class OrganizationInvitationAcceptProcessor implements ProcessorInterface
{
    public function __construct(
        private EntityManagerInterface           $entityManager,
        private OrganizationInvitationRepository $invitationRepository,
        private OrganizationMemberRepository     $organizationMemberRepository,
        private OrganizationRoleRepository       $organizationRoleRepository,
        private ChatRepository                   $chatRepository,
        private ChatMemberRepository             $chatMemberRepository,
        private ChatRoleRepository               $chatRoleRepository,
        private InvitationCodeGenerator          $codeGenerator,
        private RoleCacheService                 $roleCacheService,
        private Security                         $security,
        private MercureTopicPublisherInterface   $mercurePublisher,
        private SerializerInterface              $serializer,
        #[Autowire(service: 'limiter.organization_invitation_lookup')]
        private RateLimiterFactoryInterface      $invitationLookupLimiter,
    ) {
    }

    /**
     * @throws ExceptionInterface
     * @throws InvalidArgumentException
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): AcceptedOrganizationInvitationOutput
    {
        if (!$data instanceof AcceptOrganizationInvitationInput) {
            throw new IncorrectProcessorDataException('Expected AcceptOrganizationInvitationInput.');
        }

        $user = $this->security->getUser();
        if (!$user instanceof User || $user->getId() === null) {
            throw new AccessDeniedHttpException('Authentication required.');
        }

        $limiter = $this->invitationLookupLimiter->create('org_invite_lookup_' . $user->getId());
        if (!$limiter->consume(1)->isAccepted()) {
            throw new TooManyRequestsHttpException(null, 'Too many invitation redemption attempts. Please try again later.');
        }

        $normalizedCode = $this->codeGenerator->normalize((string) $data->code);
        if ($normalizedCode === '') {
            throw new NotFoundHttpException('Invitation not found.');
        }

        /** @var OrganizationMember $createdMembership */
        $createdMembership = $this->entityManager->wrapInTransaction(
            fn (): OrganizationMember => $this->redeemWithinTransaction($normalizedCode, $user)
        );

        $organization = $createdMembership->getOrganization();
        if (!$organization instanceof Organization || $organization->getId() === null) {
            throw new RuntimeException('Organization membership created without organization.');
        }

        $this->roleCacheService->invalidateAllUserMemberships($user->getId());
        $this->publishMercureUpdates($organization, $createdMembership);

        return new AcceptedOrganizationInvitationOutput(
            organizationId: $organization->getId(),
            organizationName: (string) $organization->getName(),
            membershipId: (int) $createdMembership->getId(),
        );
    }

    private function redeemWithinTransaction(string $normalizedCode, User $user): OrganizationMember
    {
        $invitation = $this->invitationRepository->findOneByCodeForUpdate($normalizedCode);
        $organization = $invitation?->getOrganization();

        if (
            !$invitation instanceof OrganizationInvitation
            || !$organization instanceof Organization
            || $organization->isArchived()
        ) {
            throw new NotFoundHttpException('Invitation not found.');
        }

        $existingMembership = $this->organizationMemberRepository->findOneBy([
            'organization' => $organization,
            'member' => $user,
        ]);

        if ($existingMembership instanceof OrganizationMember) {
            if ($existingMembership->isBlocked()) {
                $this->throwCodeViolation(
                    'You are blocked from joining this organization.',
                    OrganizationInvitation::ERROR_CODE_MEMBER_BLOCKED,
                    $normalizedCode,
                );
            }

            $this->throwCodeViolation(
                'You are already a member of this organization.',
                OrganizationInvitation::ERROR_CODE_ALREADY_MEMBER,
                $normalizedCode,
            );
        }

        $now = UtcDateTime::now();
        $status = $invitation->resolveStatus($now);

        if ($status === OrganizationInvitation::STATUS_REVOKED) {
            $this->throwCodeViolation(
                'This invitation has been revoked.',
                OrganizationInvitation::ERROR_CODE_REVOKED,
                $normalizedCode,
            );
        }

        if ($status === OrganizationInvitation::STATUS_EXPIRED) {
            $this->throwCodeViolation(
                'This invitation has expired.',
                OrganizationInvitation::ERROR_CODE_EXPIRED,
                $normalizedCode,
            );
        }

        if ($status === OrganizationInvitation::STATUS_MAX_USES_REACHED) {
            $this->throwCodeViolation(
                'This invitation has reached its maximum number of uses.',
                OrganizationInvitation::ERROR_CODE_MAX_USES_REACHED,
                $normalizedCode,
            );
        }

        $roles = $this->organizationRoleRepository->findBy(['value' => 'MEMBER'], null, 1);
        $memberRole = $roles[0] ?? null;
        if (!$memberRole instanceof OrganizationRole) {
            throw new RuntimeException('Default organization MEMBER role is missing.');
        }

        $membership = (new OrganizationMember())
            ->setOrganization($organization)
            ->setMember($user)
            ->setRole($memberRole)
            ->setIsBlocked(false)
            ->setInvitedBy($invitation->getCreatedBy());

        $this->entityManager->persist($membership);
        $this->addUserToGeneralChatIfPresent($organization, $user);

        $invitation->incrementUsesCount();
        $this->entityManager->flush();

        return $membership;
    }

    private function addUserToGeneralChatIfPresent(Organization $organization, User $user): void
    {
        $generalChats = $this->chatRepository->findBy([
            'organization' => $organization,
            'type' => Chat::TYPE_GENERAL,
        ], null, 1);
        $generalChat = $generalChats[0] ?? null;
        if (!$generalChat instanceof Chat) {
            return;
        }

        $existingChatMember = $this->chatMemberRepository->findOneBy([
            'chat' => $generalChat,
            'member' => $user,
        ]);
        if ($existingChatMember instanceof ChatMember) {
            return;
        }

        $chatRoles = $this->chatRoleRepository->findBy(['value' => 'MEMBER'], null, 1);
        $chatMemberRole = $chatRoles[0] ?? null;
        if ($chatMemberRole === null) {
            return;
        }

        $chatMember = (new ChatMember())
            ->setChat($generalChat)
            ->setMember($user)
            ->setRole($chatMemberRole);

        $this->entityManager->persist($chatMember);
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMercureUpdates(Organization $organization, OrganizationMember $membership): void
    {
        $orgId = $organization->getId();
        if ($orgId === null) {
            return;
        }

        $memberJson = $this->serializer->serialize(
            $membership,
            'jsonld',
            ['groups' => ['organizationMember:read']]
        );
        $this->mercurePublisher->publishToOrganizationMembers(
            $organization,
            sprintf('/organizations/%d/members', $orgId),
            $memberJson,
        );

        $orgJson = $this->serializer->serialize(
            $organization,
            'jsonld',
            ['groups' => ['organization:read']]
        );
        $this->mercurePublisher->publishToOrganizationMembers(
            $organization,
            '/organizations',
            $orgJson,
        );
    }

    private function throwCodeViolation(string $message, string $code, string $invalidValue): never
    {
        $violation = new ConstraintViolation(
            message: $message,
            messageTemplate: $message,
            parameters: [],
            root: null,
            propertyPath: 'code',
            invalidValue: $invalidValue,
            plural: null,
            code: $code,
        );

        throw new ValidationException(new ConstraintViolationList([$violation]));
    }
}
