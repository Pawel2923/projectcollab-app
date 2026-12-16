<?php

namespace App\Service\Calendar;

use App\Entity\Issue;
use App\Entity\OrganizationMember;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\User;
use App\Security\RoleHierarchy;

/**
 * Evaluates project and issue view access for a given User without requiring an HTTP
 * security token, so both HTTP endpoints and async CLI Messenger workers enforce
 * identical authorization rules.
 */
final readonly class CalendarAccessChecker
{
    public function __construct(
        private RoleHierarchy $roleHierarchy,
    ) {
    }

    public function canUserViewProject(User $user, Project $project): bool
    {
        if ($project->isArchived()) {
            return false;
        }

        if (in_array('ROLE_ADMIN', $user->getRoles(), true)) {
            return true;
        }

        $organization = $project->getOrganization();
        if ($organization !== null) {
            foreach ($organization->getOrganizationMembers() as $orgMember) {
                if (!$orgMember instanceof OrganizationMember) {
                    continue;
                }
                if ($orgMember->getMember()?->getId() !== $user->getId()) {
                    continue;
                }
                if ($orgMember->isBlocked()) {
                    return false;
                }
                $orgRole = $orgMember->getRole()?->getValue();
                if ($orgRole !== null && $this->roleHierarchy->hasPermission($orgRole, 'ADMIN')) {
                    return true;
                }
            }
        }

        foreach ($project->getProjectMembers() as $projectMember) {
            if (!$projectMember instanceof ProjectMember) {
                continue;
            }
            if ($projectMember->getMember()?->getId() !== $user->getId()) {
                continue;
            }
            if ($projectMember->isBlocked()) {
                return false;
            }
            $projectRole = $projectMember->getRole()?->getValue();

            return $projectRole !== null && $this->roleHierarchy->hasPermission($projectRole, 'VIEWER');
        }

        return false;
    }

    public function canUserViewIssue(User $user, Issue $issue): bool
    {
        $project = $issue->getProject();
        if (!$project instanceof Project) {
            return false;
        }

        return $this->canUserViewProject($user, $project);
    }
}
