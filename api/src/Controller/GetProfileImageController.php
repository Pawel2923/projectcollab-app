<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\User;
use App\Repository\OrganizationMemberRepository;
use App\Repository\UserRepository;
use App\Service\Account\ProfileImageProcessor;
use App\Service\Account\ProfileImageStorage;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;

#[AsController]
readonly class GetProfileImageController
{
    public function __construct(
        private UserRepository $userRepository,
        private OrganizationMemberRepository $organizationMemberRepository,
        private ProfileImageStorage $imageStorage,
        private Security $security,
    ) {
    }

    #[Route(
        path: '/core-api/users/{id}/image',
        name: 'api_profile_image_get',
        requirements: ['id' => '\d+'],
        methods: ['GET'],
    )]
    public function getProfileImage(int $id, Request $request): Response
    {
        $viewer = $this->security->getUser();
        if (!$viewer instanceof User || $viewer->getId() === null) {
            throw new AccessDeniedHttpException('Authentication required.');
        }

        $targetUser = $this->userRepository->find($id);
        if (!$targetUser instanceof User || $targetUser->isDeleted()) {
            throw new NotFoundHttpException('Profile image not found.');
        }

        $isAllowed = $viewer->getId() === $targetUser->getId()
            || $this->security->isGranted('ROLE_ADMIN')
            || $this->organizationMemberRepository->sharesActiveOrganization($viewer, $targetUser);

        if (!$isAllowed) {
            throw new NotFoundHttpException('Profile image not found.');
        }

        $imagePath = $targetUser->getImagePath();
        $imageVersion = $targetUser->getImageVersion();
        if ($imagePath === null || $imagePath === '' || $imageVersion === null || $imageVersion === '') {
            throw new NotFoundHttpException('Profile image not found.');
        }

        $absolutePath = $this->imageStorage->resolveAbsolutePath($imagePath);
        if ($absolutePath === null) {
            throw new NotFoundHttpException('Profile image not found.');
        }

        $response = new BinaryFileResponse($absolutePath);
        $response->headers->set('Content-Disposition', ResponseHeaderBag::DISPOSITION_INLINE);
        $response->headers->set('Content-Type', ProfileImageProcessor::OUTPUT_MIME_TYPE);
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
