<?php

namespace App\Service\SoftDelete;

use App\Entity\Chat;
use App\Entity\Issue;
use App\Entity\Organization;
use App\Entity\Project;
use App\Repository\OrganizationInvitationRepository;
use App\Service\Organization\OrganizationImageStorage;
use App\Service\Project\ProjectImageStorage;
use Doctrine\ORM\EntityManagerInterface;

/**
 * @implements SoftDeleteInterface<Organization>
 */
readonly class OrganizationSoftDeleteService implements SoftDeleteInterface
{
    public function __construct(
        private EntityManagerInterface           $entityManager,
        private OrganizationInvitationRepository $invitationRepository,
        private OrganizationImageStorage         $imageStorage,
        private ProjectImageStorage              $projectImageStorage,
    )
    {
    }

    /**
     * @inheritDoc
     */
    public function softDelete(object $entity): void
    {
        assert($entity instanceof Organization);

        $entity->setIsArchived(true);
        $imagePath = $entity->getImagePath();
        $entity->setImagePath(null);
        $entity->setImageVersion(null);
        if ($imagePath !== null && $imagePath !== '') {
            $this->imageStorage->deleteNonBlocking($imagePath, $entity->getId());
        }
        $this->invitationRepository->revokeAllActiveForOrganization($entity);

        foreach ($entity->getProjects() as $project) {
            $this->softDeleteProject($project);
        }

        foreach ($entity->getChats() as $chat) {
            $this->softDeleteChat($chat);
        }
    }

    private function softDeleteProject(Project $project): void
    {
        $project->setIsArchived(true);
        $imagePath = $project->getImagePath();
        $project->setImagePath(null);
        $project->setImageVersion(null);
        if ($imagePath !== null && $imagePath !== '') {
            $this->projectImageStorage->deleteNonBlocking($imagePath, $project->getId());
        }

        foreach ($project->getIssues() as $issue) {
            $this->softDeleteIssue($issue);
        }

        foreach ($project->getSprints() as $sprint) {
            $sprint->setIsArchived(true);
        }
    }

    private function softDeleteChat(Chat $chat): void
    {
        $chat->setIsArchived(true);

        foreach ($chat->getMessages() as $message) {
            $message->setIsDeleted(true);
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
