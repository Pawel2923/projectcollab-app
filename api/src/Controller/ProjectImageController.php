<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Organization;
use App\Entity\Project;
use App\Entity\ProjectImageAuditLog;
use App\Entity\User;
use App\Exception\InvalidProjectImageException;
use App\Repository\ProjectRepository;
use App\Security\Voter\ProjectVoter;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\Project\ProjectImageProcessor;
use App\Service\Project\ProjectImageStorage;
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
readonly class ProjectImageController
{
    public function __construct(
        private ProjectRepository $projectRepository,
        private EntityManagerInterface $entityManager,
        private ProjectImageProcessor $imageProcessor,
        private ProjectImageStorage $imageStorage,
        private Security $security,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface $serializer,
        #[Autowire(service: 'limiter.project_image_mutation_user')]
        private RateLimiterFactoryInterface $userRateLimiter,
        #[Autowire(service: 'limiter.project_image_mutation_project')]
        private RateLimiterFactoryInterface $projectRateLimiter,
    ) {
    }

    #[Route(
        path: '/core-api/projects/{id}/image',
        name: 'api_project_image_upload',
        requirements: ['id' => '\d+'],
        methods: ['POST'],
    )]
    public function upload(int $id, Request $request): JsonResponse
    {
        $user = $this->requireAuthenticatedUser();
        $project = $this->requireManageableProject($id);
        $this->enforceRateLimits($user, $project);

        $uploadedFile = $request->files->get('file');
        if (!$uploadedFile instanceof UploadedFile) {
            return new JsonResponse([
                'error' => InvalidProjectImageException::CODE_INVALID_IMAGE,
                'message' => 'A valid "file" field is required.',
            ], Response::HTTP_BAD_REQUEST);
        }

        try {
            $processed = $this->imageProcessor->processUploadedFile($uploadedFile);
        } catch (InvalidProjectImageException $e) {
            return new JsonResponse([
                'error' => $e->errorCode,
                'message' => $e->getMessage(),
            ], $e->statusCode);
        }

        $organization = $project->getOrganization();
        if (!$organization instanceof Organization || $organization->getId() === null) {
            throw new NotFoundHttpException('Project organization not found.');
        }

        $previousPath = $project->getImagePath();
        $action = $previousPath !== null && $previousPath !== ''
            ? ProjectImageAuditLog::ACTION_REPLACE
            : ProjectImageAuditLog::ACTION_UPLOAD;

        $newRelativePath = $this->imageStorage->store((int) $organization->getId(), $processed->webpBytes);

        $project->setImagePath($newRelativePath);
        $project->setImageVersion($processed->version);

        $auditLog = new ProjectImageAuditLog(
            userId: (int) $user->getId(),
            projectId: (int) $project->getId(),
            organizationId: (int) $organization->getId(),
            action: $action,
        );
        $this->entityManager->persist($auditLog);

        try {
            $this->entityManager->flush();
        } catch (Throwable $e) {
            $this->imageStorage->deleteNonBlocking($newRelativePath, $project->getId());
            throw $e;
        }

        if ($previousPath !== null && $previousPath !== '' && $previousPath !== $newRelativePath) {
            $this->imageStorage->deleteNonBlocking($previousPath, $project->getId());
        }

        $this->publishMercureUpdate($project);

        return new JsonResponse([
            'id' => $project->getId(),
            'imageVersion' => $project->getImageVersion(),
            'imageUrl' => $project->getImageUrl(),
        ], Response::HTTP_OK);
    }

    #[Route(
        path: '/core-api/projects/{id}/image',
        name: 'api_project_image_delete',
        requirements: ['id' => '\d+'],
        methods: ['DELETE'],
    )]
    public function delete(int $id): Response
    {
        $user = $this->requireAuthenticatedUser();
        $project = $this->requireManageableProject($id);
        $this->enforceRateLimits($user, $project);

        $previousPath = $project->getImagePath();
        if ($previousPath === null && $project->getImageVersion() === null) {
            return new Response(null, Response::HTTP_NO_CONTENT);
        }

        $organization = $project->getOrganization();
        if (!$organization instanceof Organization || $organization->getId() === null) {
            throw new NotFoundHttpException('Project organization not found.');
        }

        $project->setImagePath(null);
        $project->setImageVersion(null);

        $auditLog = new ProjectImageAuditLog(
            userId: (int) $user->getId(),
            projectId: (int) $project->getId(),
            organizationId: (int) $organization->getId(),
            action: ProjectImageAuditLog::ACTION_REMOVE,
        );
        $this->entityManager->persist($auditLog);
        $this->entityManager->flush();

        if ($previousPath !== null && $previousPath !== '') {
            $this->imageStorage->deleteNonBlocking($previousPath, $project->getId());
        }

        $this->publishMercureUpdate($project);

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

    private function requireManageableProject(int $id): Project
    {
        $project = $this->projectRepository->find($id);
        $organization = $project?->getOrganization();
        if (
            !$project instanceof Project
            || $project->isArchived()
            || !$organization instanceof Organization
            || $organization->isArchived()
        ) {
            throw new NotFoundHttpException('Project not found.');
        }

        if (!$this->security->isGranted(ProjectVoter::ADMIN, $project)) {
            throw new AccessDeniedHttpException('You do not have permission to manage this project image.');
        }

        return $project;
    }

    private function enforceRateLimits(User $user, Project $project): void
    {
        $userLimiter = $this->userRateLimiter->create('project_image_user_' . $user->getId());
        if (!$userLimiter->consume(1)->isAccepted()) {
            throw new TooManyRequestsHttpException(null, 'Too many project image requests. Please try again later.');
        }

        $projectLimiter = $this->projectRateLimiter->create('project_image_project_' . $project->getId());
        if (!$projectLimiter->consume(1)->isAccepted()) {
            throw new TooManyRequestsHttpException(null, 'Too many image updates for this project. Please try again later.');
        }
    }

    private function publishMercureUpdate(Project $project): void
    {
        try {
            $organizationId = $project->getOrganization()?->getId();
            $projectId = $project->getId();
            $json = $this->serializer->serialize($project, 'jsonld', ['groups' => ['project:read']]);

            if ($organizationId !== null) {
                $this->mercurePublisher->publishToProjectMembers(
                    $project,
                    sprintf('/organizations/%d/projects', $organizationId),
                    $json,
                );
            }

            if ($projectId !== null) {
                $this->mercurePublisher->publishToProjectMembers(
                    $project,
                    sprintf('/projects/%d', $projectId),
                    $json,
                );
            }
        } catch (Throwable) {
            // Mercure failure should not roll back a committed image mutation.
        }
    }
}
