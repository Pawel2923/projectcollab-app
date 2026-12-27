<?php

namespace App\Service\SoftDelete;

use App\Entity\Issue;
use App\Entity\Project;
use App\Service\Project\ProjectImageStorage;
use Doctrine\ORM\EntityManagerInterface;

/**
 * @implements SoftDeleteInterface<Project>
 */
readonly class ProjectSoftDeleteService implements SoftDeleteInterface
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private ProjectImageStorage $projectImageStorage,
    )
    {
    }

    /**
     * @inheritDoc
     */
    public function softDelete(object $entity): void
    {
        assert($entity instanceof Project);

        $entity->setIsArchived(true);
        $imagePath = $entity->getImagePath();
        $entity->setImagePath(null);
        $entity->setImageVersion(null);
        if ($imagePath !== null && $imagePath !== '') {
            $this->projectImageStorage->deleteNonBlocking($imagePath, $entity->getId());
        }

        foreach ($entity->getIssues() as $issue) {
            $this->softDeleteIssue($issue);
        }

        foreach ($entity->getSprints() as $sprint) {
            $sprint->setIsArchived(true);
        }
    }

    private function softDeleteIssue(Issue $issue): void
    {
        $issue->setIsArchived(true);

        foreach ($issue->getComments() as $comment) {
            $comment->setIsArchived(true);
        }

        foreach ($issue->getAttachments() as $attachment) {
            $this->entityManager->remove($attachment);
        }
    }
}
