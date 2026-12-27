<?php

declare(strict_types=1);

namespace App\Tests\Security;

use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\OrganizationRole;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\ProjectRole;
use App\Entity\User;
use App\Repository\ChatMemberRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\OrganizationRepository;
use App\Repository\OrganizationRoleRepository;
use App\Repository\ProjectMemberRepository;
use App\Security\AssociationChecker\OrganizationAssociationChecker;
use App\Security\RoleHierarchy;
use App\Security\Voter\ProjectVoter;
use App\Service\RoleCacheService;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\VoterInterface;

final class ProjectVoterTest extends TestCase
{
    public function testOrganizationCreatorAndAdminCanCreateProjects(): void
    {
        $voter = $this->createVoter();

        foreach (['CREATOR', 'ADMIN'] as $roleValue) {
            [$organization, $user] = $this->createOrganizationWithMember($roleValue, false);

            self::assertSame(
                VoterInterface::ACCESS_GRANTED,
                $voter->vote($this->createToken($user), $organization, [ProjectVoter::CREATE]),
                sprintf('Expected organization %s to be granted PROJECT_CREATE', $roleValue)
            );
        }
    }

    public function testOrganizationMemberBlockedUserAndOutsiderCannotCreateProjects(): void
    {
        $voter = $this->createVoter();

        [$orgForMember, $memberUser] = $this->createOrganizationWithMember('MEMBER', false);
        self::assertSame(
            VoterInterface::ACCESS_DENIED,
            $voter->vote($this->createToken($memberUser), $orgForMember, [ProjectVoter::CREATE])
        );

        foreach (['CREATOR', 'ADMIN'] as $blockedRole) {
            [$orgForBlocked, $blockedUser] = $this->createOrganizationWithMember($blockedRole, true);
            self::assertSame(
                VoterInterface::ACCESS_DENIED,
                $voter->vote($this->createToken($blockedUser), $orgForBlocked, [ProjectVoter::CREATE]),
                sprintf('Expected blocked %s to be denied PROJECT_CREATE', $blockedRole)
            );
        }

        [$organization] = $this->createOrganizationWithMember('CREATOR', false);
        $outsider = $this->createUser(999, 'outsider@example.com');
        self::assertSame(
            VoterInterface::ACCESS_DENIED,
            $voter->vote($this->createToken($outsider), $organization, [ProjectVoter::CREATE])
        );
    }

    public function testSystemAdminCanCreateProjects(): void
    {
        $voter = $this->createVoter(isSystemAdmin: true);
        [$organization] = $this->createOrganizationWithMember('CREATOR', false);
        $sysAdmin = $this->createUser(500, 'sysadmin@example.com', ['ROLE_ADMIN']);

        self::assertSame(
            VoterInterface::ACCESS_GRANTED,
            $voter->vote($this->createToken($sysAdmin), $organization, [ProjectVoter::CREATE])
        );
    }

    public function testProjectAdminGrantsCreatorAdminAndProductOwnerAndDeniesOtherRoles(): void
    {
        $voter = $this->createVoter();

        foreach (['CREATOR', 'ADMIN', 'PRODUCT_OWNER'] as $allowedRole) {
            [$project, $user] = $this->createProjectWithMember($allowedRole, false);
            self::assertSame(
                VoterInterface::ACCESS_GRANTED,
                $voter->vote($this->createToken($user), $project, [ProjectVoter::ADMIN]),
                sprintf('Expected project %s to be granted PROJECT_ADMIN', $allowedRole)
            );
        }

        foreach (['SCRUM_MASTER', 'DEVELOPER', 'EDITOR', 'MEMBER', 'VIEWER'] as $deniedRole) {
            [$project, $user] = $this->createProjectWithMember($deniedRole, false);
            self::assertSame(
                VoterInterface::ACCESS_DENIED,
                $voter->vote($this->createToken($user), $project, [ProjectVoter::ADMIN]),
                sprintf('Expected project %s to be denied PROJECT_ADMIN', $deniedRole)
            );
        }

        [$project, $blockedAdmin] = $this->createProjectWithMember('ADMIN', true);
        self::assertSame(
            VoterInterface::ACCESS_DENIED,
            $voter->vote($this->createToken($blockedAdmin), $project, [ProjectVoter::ADMIN])
        );
    }

    public function testProjectViewGrantsActiveProjectMembersAndDeniesOutsidersAndBlockedMembers(): void
    {
        $voter = $this->createVoter();

        foreach (['CREATOR', 'ADMIN', 'PRODUCT_OWNER', 'SCRUM_MASTER', 'DEVELOPER', 'EDITOR', 'MEMBER', 'VIEWER'] as $roleValue) {
            [$project, $user] = $this->createProjectWithMember($roleValue, false);
            self::assertSame(
                VoterInterface::ACCESS_GRANTED,
                $voter->vote($this->createToken($user), $project, [ProjectVoter::VIEW]),
                sprintf('Expected project %s to be granted PROJECT_VIEW', $roleValue)
            );
        }

        [$project, $blockedMember] = $this->createProjectWithMember('VIEWER', true);
        self::assertSame(
            VoterInterface::ACCESS_DENIED,
            $voter->vote($this->createToken($blockedMember), $project, [ProjectVoter::VIEW])
        );

        $outsider = $this->createUser(999, 'outsider@example.com');
        self::assertSame(
            VoterInterface::ACCESS_DENIED,
            $voter->vote($this->createToken($outsider), $project, [ProjectVoter::VIEW])
        );
    }

    private function createVoter(bool $isSystemAdmin = false): ProjectVoter
    {
        $roleCacheService = new RoleCacheService(
            new ArrayAdapter(),
            $this->createStub(OrganizationMemberRepository::class),
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class),
            new NullLogger(),
        );
        $associationChecker = new OrganizationAssociationChecker(
            $this->createStub(OrganizationRepository::class),
            $this->createStub(OrganizationRoleRepository::class),
            $roleCacheService,
            new NullLogger(),
        );
        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn($isSystemAdmin);

        return new ProjectVoter(
            $associationChecker,
            new RoleHierarchy(),
            new NullLogger(),
            $security,
        );
    }

    /**
     * @return array{Organization, User}
     */
    private function createOrganizationWithMember(string $roleValue, bool $isBlocked): array
    {
        $organization = new Organization();
        $organization->setName('Acme Corp');
        $this->setEntityId($organization, 10);

        $user = $this->createUser(1, 'user@example.com');

        $role = new OrganizationRole();
        $role->setValue($roleValue);

        $member = new OrganizationMember();
        $member->setOrganization($organization);
        $member->setMember($user);
        $member->setRole($role);
        $member->setIsBlocked($isBlocked);

        $organization->addOrganizationMember($member);

        return [$organization, $user];
    }

    /**
     * @return array{Project, User}
     */
    private function createProjectWithMember(string $projectRoleValue, bool $isBlocked): array
    {
        $organization = new Organization();
        $organization->setName('Acme Corp');
        $this->setEntityId($organization, 10);

        $project = new Project();
        $project->setName('Web Platform');
        $project->setOrganization($organization);
        $this->setEntityId($project, 25);

        $user = $this->createUser(2, 'member@example.com');

        $role = new ProjectRole();
        $role->setValue($projectRoleValue);

        $member = new ProjectMember();
        $member->setProject($project);
        $member->setMember($user);
        $member->setRole($role);
        $member->setIsBlocked($isBlocked);

        $project->addProjectMember($member);

        return [$project, $user];
    }

    /**
     * @param list<string> $roles
     */
    private function createUser(int $id, string $email, array $roles = ['ROLE_USER']): User
    {
        $user = new User();
        $user->setEmail($email);
        $user->setRoles($roles);
        $this->setEntityId($user, $id);

        return $user;
    }

    private function createToken(User $user): TokenInterface
    {
        $token = $this->createStub(TokenInterface::class);
        $token->method('getUser')->willReturn($user);

        return $token;
    }

    private function setEntityId(object $entity, int $id): void
    {
        $reflection = new ReflectionProperty($entity, 'id');
        $reflection->setValue($entity, $id);
    }
}
