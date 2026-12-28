<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Organization;
use App\Entity\OrganizationInvitation;
use App\Entity\User;
use App\Repository\OrganizationInvitationRepository;
use App\Repository\OrganizationRepository;
use App\Security\Voter\OrganizationVoter;
use App\Service\Organization\InvitationCodeGenerator;
use App\Service\Organization\OrganizationImageProcessor;
use App\Service\Organization\OrganizationImageStorage;
use App\Util\UtcDateTime;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Routing\Attribute\Route;

#[AsController]
readonly class GetOrganizationImageController
{
    public function __construct(
        private OrganizationRepository $organizationRepository,
        private OrganizationInvitationRepository $invitationRepository,
        private InvitationCodeGenerator $codeGenerator,
        private OrganizationImageStorage $imageStorage,
        private Security $security,
        #[Autowire(service: 'limiter.organization_invitation_lookup')]
        private ?RateLimiterFactoryInterface $invitationLookupLimiter = null,
    ) {
    }

    #[Route(
        path: '/core-api/organizations/{id}/image',
        name: 'api_organization_image_get',
        requirements: ['id' => '\d+'],
        methods: ['GET'],
    )]
    public function getOrganizationImage(int $id, Request $request): Response
    {
        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new AccessDeniedHttpException('Authentication required.');
        }

        $organization = $this->organizationRepository->find($id);
        if (
            !$organization instanceof Organization
            || $organization->isArchived()
            || !$this->security->isGranted(OrganizationVoter::VIEW, $organization)
        ) {
            throw new NotFoundHttpException('Organization image not found.');
        }

        return $this->buildImageResponse($request, $organization);
    }

    #[Route(
        path: '/core-api/organization_invitations/preview/{code}/image',
        name: 'api_organization_invitation_preview_image_get',
        requirements: ['code' => '[^/]+'],
        methods: ['GET'],
        priority: 10,
    )]
    public function getInvitationPreviewImage(string $code, Request $request): Response
    {
        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new AccessDeniedHttpException('Authentication required.');
        }

        if ($this->invitationLookupLimiter !== null) {
            $limit = $this->invitationLookupLimiter->create('org_invite_lookup_' . $user->getId())->consume(1);
            if (!$limit->isAccepted()) {
                $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many invitation lookup attempts. Please try again later.');
            }
        }

        $normalizedCode = $this->codeGenerator->normalize($code);
        if ($normalizedCode === '') {
            throw new NotFoundHttpException('Organization image not found.');
        }

        $invitation = $this->invitationRepository->findOneByCode($normalizedCode);
        $organization = $invitation?->getOrganization();
        if (
            !$invitation instanceof OrganizationInvitation
            || !$organization instanceof Organization
            || $organization->isArchived()
            || $invitation->resolveStatus(UtcDateTime::now()) !== OrganizationInvitation::STATUS_VALID
        ) {
            throw new NotFoundHttpException('Organization image not found.');
        }

        return $this->buildImageResponse($request, $organization);
    }

    private function buildImageResponse(Request $request, Organization $organization): Response
    {
        $imagePath = $organization->getImagePath();
        $imageVersion = $organization->getImageVersion();
        if ($imagePath === null || $imagePath === '' || $imageVersion === null || $imageVersion === '') {
            throw new NotFoundHttpException('Organization image not found.');
        }

        $absolutePath = $this->imageStorage->resolveAbsolutePath($imagePath);
        if ($absolutePath === null) {
            throw new NotFoundHttpException('Organization image not found.');
        }

        $response = new BinaryFileResponse($absolutePath);
        $response->headers->set('Content-Disposition', ResponseHeaderBag::DISPOSITION_INLINE);
        $response->headers->set('Content-Type', OrganizationImageProcessor::OUTPUT_MIME_TYPE);
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Cache-Control', 'private, max-age=3600');
        $response->setPrivate();
        $response->setMaxAge(3600);
        $response->setEtag($imageVersion);

        if ($response->isNotModified($request)) {
            return $response;
        }

        return $response;
    }
}
