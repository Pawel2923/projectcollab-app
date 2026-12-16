<?php

declare(strict_types=1);

namespace App\Controller;

use App\Entity\Project;
use App\Entity\Report;
use App\Security\Voter\ProjectVoter;
use App\Service\Report\ReportStorage;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\ResponseHeaderBag;
use Symfony\Component\HttpKernel\Attribute\AsController;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

#[AsController]
readonly class DownloadReportController
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private ReportStorage $reportStorage,
        private Security $security,
    ) {
    }

    #[Route(
        path: '/core-api/reports/{id}/download',
        name: 'api_report_download',
        requirements: ['id' => '\d+'],
        methods: ['GET'],
    )]
    public function __invoke(int $id): BinaryFileResponse
    {
        $report = $this->entityManager->getRepository(Report::class)->find($id);
        if (!$report instanceof Report) {
            throw new NotFoundHttpException('Report not found.');
        }

        $project = $report->getProject();
        if (!$project instanceof Project) {
            throw new NotFoundHttpException('Report not found.');
        }

        if ($project->isArchived() && !$this->security->isGranted('ROLE_ADMIN')) {
            throw new NotFoundHttpException('Report not found.');
        }

        if (!$this->security->isGranted(ProjectVoter::VIEW, $project)) {
            throw new AccessDeniedException('You do not have permission to download this report.');
        }

        $absolutePath = $this->reportStorage->resolveAbsolutePath($report);
        if ($absolutePath === null) {
            throw new NotFoundHttpException('Report file not found.');
        }

        $downloadFilename = basename($report->getName() ?: $absolutePath);

        $response = new BinaryFileResponse($absolutePath);
        $response->setContentDisposition(ResponseHeaderBag::DISPOSITION_ATTACHMENT, $downloadFilename);
        $response->headers->set('X-Content-Type-Options', 'nosniff');
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }
}
