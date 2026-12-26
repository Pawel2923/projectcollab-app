<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\User;
use App\Exception\InvalidProfileImageException;
use App\Service\Account\ProfileImageProcessor;
use App\Service\Account\ProfileImageStorage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Routing\Attribute\Route;
use Throwable;

#[AsController]
readonly class ProfileImageController
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private ProfileImageProcessor $imageProcessor,
        private ProfileImageStorage $imageStorage,
        private Security $security,
        #[Autowire(service: 'limiter.profile_image_mutation_user')]
        private RateLimiterFactoryInterface $userRateLimiter,
    ) {
    }

    #[Route(
        path: '/core-api/users/me/image',
        name: 'api_profile_image_upload',
        methods: ['POST'],
        priority: 10,
    )]
    public function upload(Request $request): JsonResponse
    {
        $user = $this->requireAuthenticatedUser();
        $this->enforceRateLimit($user);

        $uploadedFile = $request->files->get('file');
        if (!$uploadedFile instanceof UploadedFile) {
            return new JsonResponse([
                'error' => InvalidProfileImageException::CODE_INVALID_IMAGE,
                'message' => 'A valid "file" field is required.',
            ], Response::HTTP_BAD_REQUEST);
        }

        try {
            $processed = $this->imageProcessor->processUploadedFile($uploadedFile);
        } catch (InvalidProfileImageException $e) {
            return new JsonResponse([
                'error' => $e->errorCode,
                'message' => $e->getMessage(),
            ], $e->statusCode);
        }

        $previousPath = $user->getImagePath();
        $newFilename = $this->imageStorage->store((int) $user->getId(), $processed->webpBytes);

        $user->setImagePath($newFilename);
        $user->setImageVersion($processed->version);

        try {
            $this->entityManager->flush();
        } catch (Throwable $e) {
            $this->imageStorage->deleteNonBlocking($newFilename, $user->getId());
            throw $e;
        }

        if ($previousPath !== null && $previousPath !== '' && $previousPath !== $newFilename) {
            $this->imageStorage->deleteNonBlocking($previousPath, $user->getId());
        }

        return new JsonResponse([
            'id' => $user->getId(),
            'imageVersion' => $user->getImageVersion(),
            'imageUrl' => $user->getImageUrl(),
        ], Response::HTTP_OK);
    }

    #[Route(
        path: '/core-api/users/me/image',
        name: 'api_profile_image_delete',
        methods: ['DELETE'],
        priority: 10,
    )]
    public function delete(): Response
    {
        $user = $this->requireAuthenticatedUser();
        $this->enforceRateLimit($user);

        $previousPath = $user->getImagePath();
        if ($previousPath === null && $user->getImageVersion() === null) {
            return new Response(null, Response::HTTP_NO_CONTENT);
        }

        $user->setImagePath(null);
        $user->setImageVersion(null);
        $this->entityManager->flush();

        if ($previousPath !== null && $previousPath !== '') {
            $this->imageStorage->deleteNonBlocking($previousPath, $user->getId());
        }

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

    private function enforceRateLimit(User $user): void
    {
        $userLimiter = $this->userRateLimiter->create('profile_image_user_' . $user->getId());
        if (!$userLimiter->consume(1)->isAccepted()) {
            throw new TooManyRequestsHttpException(null, 'Too many profile image requests. Please try again later.');
        }
    }
}
