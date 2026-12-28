<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Organization;
use App\Entity\Project;
use App\Entity\User;
use App\Repository\ProjectRepository;
use App\Security\Voter\ProjectVoter;
use App\Service\Project\ProjectImageProcessor;
use App\Service\Project\ProjectImageStorage;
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
readonly class GetProjectImageController
{
    public function __construct(
        private ProjectRepository $projectRepository,
        private ProjectImageStorage $imageStorage,
        private Security $security,
    ) {
    }

    #[Route(
        path: '/core-api/projects/{id}/image',
        name: 'api_project_image_get',
        requirements: ['id' => '\d+'],
        methods: ['GET'],
    )]
    public function getProjectImage(int $id, Request $request): Response
    {
        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new AccessDeniedHttpException('Authentication required.');
        }

        $project = $this->projectRepository->find($id);
        $organization = $project?->getOrganization();
        if (
            !$project instanceof Project
            || $project->isArchived()
            || !$organization instanceof Organization
            || $organization->isArchived()
            || !$this->security->isGranted(ProjectVoter::VIEW, $project)
        ) {
            throw new NotFoundHttpException('Project image not found.');
        }

        $imagePath = $project->getImagePath();
        $imageVersion = $project->getImageVersion();
        if ($imagePath === null || $imagePath === '' || $imageVersion === null || $imageVersion === '') {
            throw new NotFoundHttpException('Project image not found.');
        }

        $absolutePath = $this->imageStorage->resolveAbsolutePath($imagePath, $organization->getId());
        if ($absolutePath === null) {
            throw new NotFoundHttpException('Project image not found.');
        }

        $response = new BinaryFileResponse($absolutePath);
        $response->headers->set('Content-Disposition', ResponseHeaderBag::DISPOSITION_INLINE);
        $response->headers->set('Content-Type', ProjectImageProcessor::OUTPUT_MIME_TYPE);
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
