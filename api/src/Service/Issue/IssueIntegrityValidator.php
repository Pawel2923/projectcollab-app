<?php

namespace App\Service\Issue;

use App\Entity\Issue;
use App\Entity\OrganizationMember;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\User;
use App\Security\RoleHierarchy;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

readonly class IssueIntegrityValidator
{
    public function __construct(
        private RoleHierarchy $roleHierarchy,
    )
    {
    }

    public function validate(Issue $issue): void
    {
        $project = $issue->getProject();
        if (!$project instanceof Project) {
            throw new UnprocessableEntityHttpException('Issue must belong to a project.');
        }

        $projectId = $project->getId();

        $status = $issue->getStatus();
        if ($status !== null && $status->getProject()?->getId() !== $projectId) {
            throw new UnprocessableEntityHttpException('Issue status must belong to the same project.');
        }

        $type = $issue->getType();
        if ($type !== null && $type->getProject()?->getId() !== $projectId) {
            throw new UnprocessableEntityHttpException('Issue type must belong to the same project.');
        }

        $resolution = $issue->getResolution();
        if ($resolution !== null && $resolution->getProject()?->getId() !== $projectId) {
            throw new UnprocessableEntityHttpException('Issue resolution must belong to the same project.');
        }

        $this->validateParentIssue($issue, $projectId);
        $this->validateRelatedIssues($issue, $projectId);
        $this->validateAssignees($issue, $project);
    }

    private function validateParentIssue(Issue $issue, ?int $projectId): void
    {
        $parent = $issue->getParentIssue();
        if ($parent === null) {
            return;
        }

        if ($this->isSameIssue($issue, $parent)) {
            throw new UnprocessableEntityHttpException('An issue cannot be its own parent.');
        }

        if ($parent->isArchived()) {
            throw new UnprocessableEntityHttpException('Parent issue cannot be archived.');
        }

        if ($parent->getProject()?->getId() !== $projectId) {
            throw new UnprocessableEntityHttpException('Parent issue must belong to the same project.');
        }

        // Guard against cycles in the ancestor chain
        $visited = [];
        $current = $parent;
        $maxDepth = 50;
        for ($i = 0; $i < $maxDepth && $current !== null; $i++) {
            $currentId = $current->getId();
            if ($currentId !== null) {
                if (isset($visited[$currentId])) {
                    break;
                }
                $visited[$currentId] = true;
            }
            if ($this->isSameIssue($issue, $current)) {
                throw new UnprocessableEntityHttpException('Circular parent issue hierarchy is not allowed.');
            }
            $current = $current->getParentIssue();
        }
    }

    private function validateRelatedIssues(Issue $issue, ?int $projectId): void
    {
        foreach ($issue->getRelatedIssues() as $related) {
            if ($this->isSameIssue($issue, $related)) {
                throw new UnprocessableEntityHttpException('An issue cannot be related to itself.');
            }

            if ($related->isArchived()) {
                throw new UnprocessableEntityHttpException('Related issue cannot be archived.');
            }

            if ($related->getProject()?->getId() !== $projectId) {
                throw new UnprocessableEntityHttpException('Related issues must belong to the same project.');
            }
        }
    }

    private function validateAssignees(Issue $issue, Project $project): void
    {
        foreach ($issue->getAssignees() as $assignee) {
            if (!$this->canBeAssignedToProject($assignee, $project)) {
                throw new UnprocessableEntityHttpException('All assignees must be active members of the project.');
            }
        }
    }

    private function canBeAssignedToProject(User $user, Project $project): bool
    {
        $userId = $user->getId();
        if ($userId === null) {
            return false;
        }

        foreach ($project->getProjectMembers() as $projectMember) {
            if (
                $projectMember instanceof ProjectMember
                && $projectMember->getMember()?->getId() === $userId
                && !$projectMember->isBlocked()
            ) {
                return true;
            }
        }

        $organization = $project->getOrganization();
        if ($organization !== null) {
            foreach ($organization->getOrganizationMembers() as $orgMember) {
                if (
                    $orgMember instanceof OrganizationMember
                    && $orgMember->getMember()?->getId() === $userId
                    && !$orgMember->isBlocked()
                ) {
                    $orgRole = $orgMember->getRole()?->getValue();
                    if ($orgRole !== null && $this->roleHierarchy->hasPermission($orgRole, 'ADMIN')) {
                        return true;
                    }
                }
            }
        }

        return false;
    }

    private function isSameIssue(Issue $a, Issue $b): bool
    {
        if ($a === $b) {
            return true;
        }

        return $a->getId() !== null && $a->getId() === $b->getId();
    }
}
