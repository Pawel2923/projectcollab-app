<?php

namespace App\Security\Voter;

use App\Entity\Issue;
use App\Entity\OrganizationMember;
use App\Entity\Project;
use App\Entity\User;
use App\Security\AssociationChecker\ProjectAssociationChecker;
use App\Security\RoleHierarchy;
use Psr\Cache\InvalidArgumentException;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\Voter;

final class IssueVoter extends Voter
{
    public const string EDIT = 'ISSUE_EDIT';
    public const string VIEW = 'ISSUE_VIEW';
    public const string DELETE = 'ISSUE_DELETE';
    public const string CREATE = 'ISSUE_CREATE';

    public function __construct(
        private readonly ProjectAssociationChecker $projectAssociationChecker,
        private readonly RoleHierarchy             $roleHierarchy,
        private readonly LoggerInterface           $logger,
        private readonly Security                  $security
    )
    {
    }

    protected function supports(string $attribute, mixed $subject): bool
    {
        return in_array($attribute, [self::EDIT, self::VIEW, self::DELETE, self::CREATE], true)
            && $subject instanceof Issue;
    }

    /**
     * @throws InvalidArgumentException
     */
    protected function voteOnAttribute(string $attribute, mixed $subject, TokenInterface $token): bool
    {
        $user = $token->getUser();

        if (!$user instanceof User) {
            return false;
        }

        /** @var Issue $issue */
        $issue = $subject;

        if ($this->security->isGranted('ROLE_ADMIN')) {
            $this->logger->info('IssueVoter: Granted access via ROLE_ADMIN');
            return true;
        }

        $project = $issue->getProject();

        if (!$project) {
            $this->logger->warning('IssueVoter: Issue has no associated project', [
                'issueId' => $issue->getId(),
            ]);
            return false;
        }

        if ($this->isBlockedInOrganization($user, $project)) {
            $this->logger->info('IssueVoter: Denied access because user is blocked in organization', [
                'userId' => $user->getId(),
                'projectId' => $project->getId(),
                'attribute' => $attribute,
            ]);
            return false;
        }

        if ($this->isOrganizationAdmin($user, $project)) {
            $this->logger->info('IssueVoter: Granted access via organization ADMIN/CREATOR role', [
                'userId' => $user->getId(),
                'projectId' => $project->getId(),
                'attribute' => $attribute,
            ]);
            return true;
        }

        // Check if user is a member of the project
        if (!$this->projectAssociationChecker->isMemberOf($user, $project)) {
            $this->logger->info('IssueVoter: User is not a project member', [
                'userId' => $user->getId(),
                'projectId' => $project->getId(),
                'attribute' => $attribute,
            ]);
            return false;
        }

        // Get user's role in the project
        $roleObject = $this->projectAssociationChecker->getRoleFromEntity($user->getId(), $project);
        $userRole = $roleObject?->getValue();

        if (!$userRole) {
            $this->logger->warning('IssueVoter: User has no role in project', [
                'userId' => $user->getId(),
                'projectId' => $project->getId(),
            ]);
            return false;
        }

        $this->logger->debug('IssueVoter: Checking permission', [
            'attribute' => $attribute,
            'userRole' => $userRole,
            'issueId' => $issue->getId(),
            'projectId' => $project->getId(),
        ]);

        return match ($attribute) {
            self::VIEW => $this->canView($userRole),
            self::EDIT => $this->canEdit($userRole),
            self::DELETE => $this->canDelete($userRole),
            self::CREATE => $this->canCreate($userRole),
            default => false,
        };
    }

    private function isBlockedInOrganization(User $user, Project $project): bool
    {
        $organization = $project->getOrganization();
        if ($organization === null) {
            return false;
        }

        $organizationMember = $organization->getOrganizationMembers()
            ->filter(fn(OrganizationMember $member) => $member->getMember()?->getId() === $user->getId())
            ->first();

        return $organizationMember instanceof OrganizationMember && $organizationMember->isBlocked();
    }

    private function isOrganizationAdmin(User $user, Project $project): bool
    {
        $organization = $project->getOrganization();
        if ($organization === null) {
            return false;
        }

        $organizationMember = $organization->getOrganizationMembers()
            ->filter(fn(OrganizationMember $member) => $member->getMember()?->getId() === $user->getId())
            ->first();

        if (!$organizationMember instanceof OrganizationMember || $organizationMember->isBlocked()) {
            return false;
        }

        $orgRole = $organizationMember->getRole()?->getValue();

        return $orgRole !== null && $this->roleHierarchy->hasPermission($orgRole, 'ADMIN');
    }

    private function canView(string $userRole): bool
    {
        // All project members can view issues (VIEWER and above)
        return $this->roleHierarchy->hasPermission($userRole, 'VIEWER');
    }

    private function canEdit(string $userRole): bool
    {
        // EDITOR and above (including DEVELOPER, SCRUM_MASTER, ADMIN, PRODUCT_OWNER, CREATOR) can edit issues
        return $this->roleHierarchy->hasPermission($userRole, 'EDITOR');
    }

    private function canDelete(string $userRole): bool
    {
        // EDITOR and above (matching ISSUE_EDIT) can archive/delete issues
        return $this->roleHierarchy->hasPermission($userRole, 'EDITOR');
    }

    private function canCreate(string $userRole): bool
    {
        // DEVELOPER and above can create issues
        return $this->roleHierarchy->hasPermission($userRole, 'DEVELOPER');
    }
}
