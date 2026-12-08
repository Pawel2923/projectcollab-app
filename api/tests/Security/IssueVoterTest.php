<?php

declare(strict_types=1);

namespace App\Tests\Security;

use App\Entity\Issue;
use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\OrganizationRole;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\ProjectRole;
use App\Entity\User;
use App\Repository\ChatMemberRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\ProjectMemberRepository;
use App\Repository\ProjectRoleRepository;
use App\Security\AssociationChecker\ProjectAssociationChecker;
use App\Security\RoleHierarchy;
use App\Security\Voter\IssueVoter;
use App\Service\RoleCacheService;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\VoterInterface;

final class IssueVoterTest extends TestCase
{
    public function testOrganizationAdminAndCreatorAreGrantedAllIssuePermissions(): void
    {
        $voter = $this->createVoter();

        foreach (['ADMIN', 'CREATOR'] as $orgRoleValue) {
            $user = $this->createUser(10, 'orgadmin@example.com');
            $organization = $this->createOrganization(1);
            $orgRole = (new OrganizationRole())->setValue($orgRoleValue);
            $orgMember = (new OrganizationMember())
                ->setMember($user)
                ->setOrganization($organization)
                ->setRole($orgRole)
                ->setIsBlocked(false);
            $organization->addOrganizationMember($orgMember);

            $project = $this->createProject(5, $organization);
            $issue = $this->createIssue(100, $project);
            $token = $this->createToken($user);

            foreach ([IssueVoter::VIEW, IssueVoter::CREATE, IssueVoter::EDIT, IssueVoter::DELETE] as $attr) {
                self::assertSame(
                    VoterInterface::ACCESS_GRANTED,
                    $voter->vote($token, $issue, [$attr]),
                    sprintf('Expected org %s to be granted %s', $orgRoleValue, $attr)
                );
            }
        }
    }

    public function testBlockedOrganizationAdminIsDeniedWithoutProjectMembership(): void
    {
        $voter = $this->createVoter();
        $user = $this->createUser(11, 'blocked@example.com');
        $organization = $this->createOrganization(1);
        $orgMember = (new OrganizationMember())
            ->setMember($user)
            ->setOrganization($organization)
            ->setRole((new OrganizationRole())->setValue('ADMIN'))
            ->setIsBlocked(true);
        $organization->addOrganizationMember($orgMember);

        $project = $this->createProject(5, $organization);
        $issue = $this->createIssue(101, $project);

        self::assertSame(
            VoterInterface::ACCESS_DENIED,
            $voter->vote($this->createToken($user), $issue, [IssueVoter::VIEW])
        );
    }

    public function testProjectRolePermissionsForIssueEditAndDelete(): void
    {
        $voter = $this->createVoter();
        $organization = $this->createOrganization(1);

        $editAllowed = ['CREATOR', 'PRODUCT_OWNER', 'ADMIN', 'SCRUM_MASTER', 'DEVELOPER', 'EDITOR'];
        $editDenied = ['MEMBER', 'VIEWER'];
        $deleteAllowed = ['CREATOR', 'PRODUCT_OWNER', 'ADMIN', 'SCRUM_MASTER', 'DEVELOPER', 'EDITOR'];
        $deleteDenied = ['MEMBER', 'VIEWER'];

        foreach (array_merge($editAllowed, $editDenied) as $index => $roleValue) {
            $user = $this->createUser(20 + $index, sprintf('user%d@example.com', $index));
            $project = $this->createProject(50 + $index, $organization);
            $member = (new ProjectMember())
                ->setMember($user)
                ->setProject($project)
                ->setRole((new ProjectRole())->setValue($roleValue))
                ->setIsBlocked(false);
            $project->addProjectMember($member);
            $issue = $this->createIssue(200 + $index, $project);
            $token = $this->createToken($user);

            self::assertSame(
                in_array($roleValue, $editAllowed, true) ? VoterInterface::ACCESS_GRANTED : VoterInterface::ACCESS_DENIED,
                $voter->vote($token, $issue, [IssueVoter::EDIT]),
                sprintf('Unexpected ISSUE_EDIT vote for role %s', $roleValue)
            );

            self::assertSame(
                in_array($roleValue, $deleteAllowed, true) ? VoterInterface::ACCESS_GRANTED : VoterInterface::ACCESS_DENIED,
                $voter->vote($token, $issue, [IssueVoter::DELETE]),
                sprintf('Unexpected ISSUE_DELETE vote for role %s', $roleValue)
            );
        }
    }

    private function createVoter(): IssueVoter
    {
        $cache = $this->createStub(\Symfony\Contracts\Cache\CacheInterface::class);
        $cache->method('get')->willReturn([
            'organizations' => [],
            'projects' => [],
            'chats' => [],
        ]);

        $roleCache = new RoleCacheService(
            $cache,
            $this->createStub(OrganizationMemberRepository::class),
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class),
            new NullLogger()
        );

        $checker = new ProjectAssociationChecker(
            $this->createStub(ProjectRoleRepository::class),
            $roleCache,
            new NullLogger()
        );

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(false);

        return new IssueVoter($checker, new RoleHierarchy(), new NullLogger(), $security);
    }

    private function createToken(User $user): TokenInterface
    {
        $token = $this->createStub(TokenInterface::class);
        $token->method('getUser')->willReturn($user);
        return $token;
    }

    private function createUser(int $id, string $email): User
    {
        $user = (new User())->setEmail($email);
        $this->setEntityId($user, $id);
        return $user;
    }

    private function createOrganization(int $id): Organization
    {
        $org = (new Organization())->setName('Org');
        $this->setEntityId($org, $id);
        return $org;
    }

    private function createProject(int $id, Organization $organization): Project
    {
        $project = (new Project())->setName('Proj')->setOrganization($organization);
        $this->setEntityId($project, $id);
        return $project;
    }

    private function createIssue(int $id, Project $project): Issue
    {
        $issue = (new Issue())->setTitle('Test')->setProject($project);
        $this->setEntityId($issue, $id);
        return $issue;
    }

    private function setEntityId(object $entity, int $id): void
    {
        $ref = new ReflectionProperty($entity, 'id');
        $ref->setValue($entity, $id);
    }
}
