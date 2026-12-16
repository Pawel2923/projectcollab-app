<?php

namespace App\State\OrganizationInvitation;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Organization;
use App\Entity\OrganizationInvitation;
use App\Repository\OrganizationInvitationRepository;
use App\Repository\OrganizationRepository;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * @implements ProviderInterface<OrganizationInvitation>
 */
final readonly class OrganizationInvitationCollectionProvider implements ProviderInterface
{
    public function __construct(
        private OrganizationRepository           $organizationRepository,
        private OrganizationInvitationRepository $invitationRepository,
        private Security                         $security,
        private RequestStack                     $requestStack,
    ) {
    }

    /**
     * @return list<OrganizationInvitation>
     */
    public function provide(Operation $operation, array $uriVariables = [], array $context = []): array
    {
        $filters = $context['filters'] ?? [];
        $rawOrganizationId = $filters['organizationId']
            ?? $this->requestStack->getCurrentRequest()?->query->get('organizationId');

        if ($rawOrganizationId === null || $rawOrganizationId === '' || !is_numeric((string) $rawOrganizationId)) {
            throw new BadRequestHttpException('Query parameter "organizationId" is required.');
        }

        $organizationId = (int) $rawOrganizationId;
        if ($organizationId <= 0) {
            throw new BadRequestHttpException('Query parameter "organizationId" must be a positive integer.');
        }

        $organization = $this->organizationRepository->find($organizationId);
        if (!$organization instanceof Organization || $organization->isArchived()) {
            throw new NotFoundHttpException('Organization not found.');
        }

        if (!$this->security->isGranted('ORGANIZATION_ADMIN', $organization)) {
            throw new AccessDeniedHttpException('Only organization administrators can view invitations.');
        }

        return $this->invitationRepository->findActiveByOrganization($organization);
    }
}
