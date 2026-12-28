<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Organization;
use App\Entity\OrganizationImageAuditLog;
use App\Entity\User;
use App\Exception\InvalidOrganizationImageException;
use App\Repository\OrganizationRepository;
use App\Security\Voter\OrganizationVoter;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\Organization\OrganizationImageProcessor;
use App\Service\Organization\OrganizationImageStorage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Serializer\SerializerInterface;
use Throwable;

#[AsController]
readonly class OrganizationImageController
{
    public function __construct(
        private OrganizationRepository $organizationRepository,
        private EntityManagerInterface $entityManager,
        private OrganizationImageProcessor $imageProcessor,
        private OrganizationImageStorage $imageStorage,
        private Security $security,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface $serializer,
        #[Autowire(service: 'limiter.organization_image_mutation_user')]
        private RateLimiterFactoryInterface $userRateLimiter,
        #[Autowire(service: 'limiter.organization_image_mutation_org')]
        private RateLimiterFactoryInterface $organizationRateLimiter,
    ) {
    }

    #[Route(
        path: '/core-api/organizations/{id}/image',
        name: 'api_organization_image_upload',
        requirements: ['id' => '\d+'],
        methods: ['POST'],
    )]
    public function upload(int $id, Request $request): JsonResponse
    {
        $user = $this->requireAuthenticatedUser();
        $organization = $this->requireManageableOrganization($id);
        $this->enforceRateLimits($user, $organization);

        $uploadedFile = $request->files->get('file');
        if (!$uploadedFile instanceof UploadedFile) {
            return new JsonResponse([
                'error' => InvalidOrganizationImageException::CODE_INVALID_IMAGE,
                'message' => 'A valid "file" field is required.',
            ], Response::HTTP_BAD_REQUEST);
        }

        try {
            $processed = $this->imageProcessor->processUploadedFile($uploadedFile);
        } catch (InvalidOrganizationImageException $e) {
            return new JsonResponse([
                'error' => $e->errorCode,
                'message' => $e->getMessage(),
            ], $e->statusCode);
        }

        $previousPath = $organization->getImagePath();
        $action = $previousPath !== null && $previousPath !== ''
            ? OrganizationImageAuditLog::ACTION_REPLACE
            : OrganizationImageAuditLog::ACTION_UPLOAD;

        $newFilename = $this->imageStorage->store($processed->webpBytes);

        $organization->setImagePath($newFilename);
        $organization->setImageVersion($processed->version);

        $auditLog = new OrganizationImageAuditLog(
            userId: (int) $user->getId(),
            organizationId: (int) $organization->getId(),
            action: $action,
        );
        $this->entityManager->persist($auditLog);

        try {
            $this->entityManager->flush();
        } catch (Throwable $e) {
            $this->imageStorage->deleteNonBlocking($newFilename, $organization->getId());
            throw $e;
        }

        if ($previousPath !== null && $previousPath !== '' && $previousPath !== $newFilename) {
            $this->imageStorage->deleteNonBlocking($previousPath, $organization->getId());
        }

        $this->publishMercureUpdate($organization);

        return new JsonResponse([
            'id' => $organization->getId(),
            'imageVersion' => $organization->getImageVersion(),
            'imageUrl' => $organization->getImageUrl(),
        ], Response::HTTP_OK);
    }

    #[Route(
        path: '/core-api/organizations/{id}/image',
        name: 'api_organization_image_delete',
        requirements: ['id' => '\d+'],
        methods: ['DELETE'],
    )]
    public function delete(int $id): Response
    {
        $user = $this->requireAuthenticatedUser();
        $organization = $this->requireManageableOrganization($id);
        $this->enforceRateLimits($user, $organization);

        $previousPath = $organization->getImagePath();
        if ($previousPath === null && $organization->getImageVersion() === null) {
            return new Response(null, Response::HTTP_NO_CONTENT);
        }

        $organization->setImagePath(null);
        $organization->setImageVersion(null);

        $auditLog = new OrganizationImageAuditLog(
            userId: (int) $user->getId(),
            organizationId: (int) $organization->getId(),
            action: OrganizationImageAuditLog::ACTION_REMOVE,
        );
        $this->entityManager->persist($auditLog);
        $this->entityManager->flush();

        if ($previousPath !== null && $previousPath !== '') {
            $this->imageStorage->deleteNonBlocking($previousPath, $organization->getId());
        }

        $this->publishMercureUpdate($organization);

        return new Response(null, Response::HTTP_NO_CONTENT);
    }

    private function requireAuthenticatedUser(): User
    {
        $user = $this->security->getUser();
        if (!$user instanceof User || $user->getId() === null) {
            throw new AccessDeniedHttpException('Authentication required.');
        }

        return $user;
    }

    private function requireManageableOrganization(int $id): Organization
    {
        $organization = $this->organizationRepository->find($id);
        if (!$organization instanceof Organization || $organization->isArchived()) {
            throw new NotFoundHttpException('Organization not found.');
        }

        if (!$this->security->isGranted(OrganizationVoter::ADMIN, $organization)) {
            throw new AccessDeniedHttpException('You do not have permission to manage this organization image.');
        }

        return $organization;
    }

    private function enforceRateLimits(User $user, Organization $organization): void
    {
        $userLimiter = $this->userRateLimiter->create('org_image_user_' . $user->getId());
        if (!$userLimiter->consume(1)->isAccepted()) {
            throw new TooManyRequestsHttpException(null, 'Too many organization image requests. Please try again later.');
        }

        $orgLimiter = $this->organizationRateLimiter->create('org_image_org_' . $organization->getId());
        if (!$orgLimiter->consume(1)->isAccepted()) {
            throw new TooManyRequestsHttpException(null, 'Too many image updates for this organization. Please try again later.');
        }
    }

    private function publishMercureUpdate(Organization $organization): void
    {
        try {
            $json = $this->serializer->serialize($organization, 'jsonld', ['groups' => ['organization:read']]);
            $this->mercurePublisher->publishToOrganizationMembers($organization, '/organizations', $json);
        } catch (Throwable) {
            // Mercure failure should not roll back a committed image mutation.
        }
    }
}
