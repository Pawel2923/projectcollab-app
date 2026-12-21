<?php

namespace App\State\OrganizationInvitation;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use ApiPlatform\Validator\Exception\ValidationException;
use App\DTO\OrganizationInvitation\OrganizationInvitationPreviewOutput;
use App\Entity\OrganizationInvitation;
use App\Entity\OrganizationMember;
use App\Entity\User;
use App\Repository\OrganizationInvitationRepository;
use App\Repository\OrganizationMemberRepository;
use App\Service\Organization\InvitationCodeGenerator;
use App\Util\UtcDateTime;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Validator\ConstraintViolation;
use Symfony\Component\Validator\ConstraintViolationList;

/**
 * @implements ProviderInterface<OrganizationInvitationPreviewOutput>
 */
final readonly class OrganizationInvitationPreviewProvider implements ProviderInterface
{
    public function __construct(
        private OrganizationInvitationRepository $invitationRepository,
        private OrganizationMemberRepository     $organizationMemberRepository,
        private InvitationCodeGenerator          $codeGenerator,
        private Security                         $security,
        #[Autowire(service: 'limiter.organization_invitation_lookup')]
        private RateLimiterFactoryInterface      $invitationLookupLimiter,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): OrganizationInvitationPreviewOutput
    {
        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new AccessDeniedHttpException('Authentication required.');
        }

        $limiter = $this->invitationLookupLimiter->create('org_invite_lookup_' . $user->getId());
        if (!$limiter->consume(1)->isAccepted()) {
            throw new TooManyRequestsHttpException(null, 'Too many invitation lookup attempts. Please try again later.');
        }

        $rawCode = isset($uriVariables['code']) ? (string) $uriVariables['code'] : '';
        $normalizedCode = $this->codeGenerator->normalize($rawCode);
        if ($normalizedCode === '') {
            throw new NotFoundHttpException('Invitation not found.');
        }

        $invitation = $this->invitationRepository->findOneByCode($normalizedCode);
        $organization = $invitation?->getOrganization();
        if (
            !$invitation instanceof OrganizationInvitation
            || $organization === null
            || $organization->isArchived()
            || $organization->getId() === null
        ) {
            throw new NotFoundHttpException('Invitation not found.');
        }

        $status = $invitation->resolveStatus(UtcDateTime::now());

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

        $existingMembership = $this->organizationMemberRepository->findOneBy([
            'organization' => $organization,
            'member' => $user,
        ]);

        $isBlocked = $existingMembership instanceof OrganizationMember && (bool) $existingMembership->isBlocked();
        $alreadyMember = $existingMembership instanceof OrganizationMember && !$isBlocked;

        $imageVersion = $organization->getImageVersion();
        $imageUrl = ($imageVersion !== null && $imageVersion !== '')
            ? sprintf('/core-api/organization_invitations/preview/%s/image?v=%s', rawurlencode($invitation->getCode()), $imageVersion)
            : null;

        return new OrganizationInvitationPreviewOutput(
            code: $invitation->getCode(),
            organizationId: $organization->getId(),
            organizationName: (string) $organization->getName(),
            status: $status,
            alreadyMember: $alreadyMember,
            isBlocked: $isBlocked,
            expiresAt: $invitation->getExpiresAt(),
            imageVersion: $imageVersion,
            imageUrl: $imageUrl,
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
