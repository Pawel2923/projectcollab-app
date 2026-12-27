<?php

declare(strict_types=1);

namespace App\Tests\State\ProjectMember;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Doctrine\Common\State\RemoveProcessor;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\ProjectRole;
use App\Entity\User;
use App\Repository\ChatMemberRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\OrganizationRepository;
use App\Repository\OrganizationRoleRepository;
use App\Repository\ProjectMemberRepository;
use App\Repository\ProjectRoleRepository;
use App\Security\AssociationChecker\OrganizationAssociationChecker;
use App\Service\RoleCacheService;
use App\State\ProjectMember\ProjectMemberCreateProcessor;
use App\State\ProjectMember\ProjectMemberDeleteProcessor;
use App\State\ProjectMember\ProjectMemberUpdateProcessor;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\UnitOfWork;
use Doctrine\Persistence\ManagerRegistry;
use Doctrine\Persistence\ObjectManager;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Serializer\SerializerInterface;

final class ProjectMemberProcessorsTest extends KernelTestCase
{
    public function testProjectMemberSerializationIncludesUserId(): void
    {
        self::bootKernel();
        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);

        $org = $this->createOrganization(1);
        $project = $this->createProject(11, $org);
        $user = $this->createUser(42, 'john.doe@example.com', 'John Doe');
        $membership = $this->createProjectMember(101, $project, $user, $this->createRole('CREATOR'));

        $payload = json_decode(
            $serializer->serialize($membership, 'jsonld', ['groups' => ['projectMember:read']]),
            true,
            512,
            \JSON_THROW_ON_ERROR
        );

        self::assertArrayHasKey('member', $payload);
        self::assertSame(42, $payload['member']['id']);
        self::assertSame('john.doe@example.com', $payload['member']['email']);
        self::assertSame('John Doe', $payload['member']['username']);
    }

    public function testCreateProcessorRejectsAssigningCreatorRole(): void
    {
        $org = $this->createOrganization(1);
        $project = $this->createProject(11, $org);
        $admin = $this->createUser(10, 'admin@example.com', 'Admin');
        $invitee = $this->createUser(42, 'invitee@example.com', 'Invitee');

        $newMember = new ProjectMember();
        $newMember->setProject($project);
        $newMember->setMember($invitee);
        $newMember->setRole($this->createRole('CREATOR'));

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($admin);
        $security->method('isGranted')->willReturn(true);

        $objectManager = $this->createStub(ObjectManager::class);
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager);

        $roleCache = new RoleCacheService(
            new ArrayAdapter(),
            $this->createStub(OrganizationMemberRepository::class),
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class)
        );

        $processor = new ProjectMemberCreateProcessor(
            $security,
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ProjectRoleRepository::class),
            $this->createStub(OrganizationMemberRepository::class),
            new PersistProcessor($managerRegistry),
            new NullLogger(),
            $roleCache,
            $this->createStub(HubInterface::class),
            $this->createStub(SerializerInterface::class)
        );

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($newMember, new Post());
    }

    public function testCreateProcessorRejectsNonOrganizationMemberOrBlockedMember(): void
    {
        $org = $this->createOrganization(1);
        $project = $this->createProject(11, $org);
        $admin = $this->createUser(10, 'admin@example.com', 'Admin');
        $outsider = $this->createUser(42, 'outsider@example.com', 'Outsider');

        $newMember = new ProjectMember();
        $newMember->setProject($project);
        $newMember->setMember($outsider);
        $newMember->setRole($this->createRole('DEVELOPER'));

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($admin);
        $security->method('isGranted')->willReturn(true);

        $blockedOrgMember = new OrganizationMember();
        $blockedOrgMember->setOrganization($org);
        $blockedOrgMember->setMember($outsider);
        $blockedOrgMember->setIsBlocked(true);

        $orgMemberRepository = $this->createStub(OrganizationMemberRepository::class);
        $orgMemberRepository->method('findOneBy')->willReturn($blockedOrgMember);

        $objectManager = $this->createStub(ObjectManager::class);
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager);

        $roleCache = new RoleCacheService(
            new ArrayAdapter(),
            $orgMemberRepository,
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class)
        );

        $processor = new ProjectMemberCreateProcessor(
            $security,
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ProjectRoleRepository::class),
            $orgMemberRepository,
            new PersistProcessor($managerRegistry),
            new NullLogger(),
            $roleCache,
            $this->createStub(HubInterface::class),
            $this->createStub(SerializerInterface::class)
        );

        $this->expectException(BadRequestHttpException::class);
        $processor->process($newMember, new Post());
    }

    public function testUpdateProcessorRejectsDowngradingProductOwnerWithoutOrgAdminGrant(): void
    {
        $org = $this->createOrganization(1);
        $project = $this->createProject(11, $org);
        $projectAdmin = $this->createUser(10, 'proj-admin@example.com', 'Project Admin');
        $po = $this->createUser(42, 'po@example.com', 'PO');
        $membership = $this->createProjectMember(101, $project, $po, $this->createRole('DEVELOPER'));

        $processor = $this->createUpdateProcessor($projectAdmin, $this->createRole('PRODUCT_OWNER'), isOrgAdmin: false);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($membership, new Patch());
    }

    public function testUpdateProcessorRejectsSelfRoleChange(): void
    {
        $org = $this->createOrganization(1);
        $project = $this->createProject(11, $org);
        $admin = $this->createUser(42, 'admin@example.com', 'Admin');
        $membership = $this->createProjectMember(101, $project, $admin, $this->createRole('VIEWER'));

        $processor = $this->createUpdateProcessor($admin, $this->createRole('ADMIN'));

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($membership, new Patch());
    }

    public function testUpdateProcessorRejectsChangingCreatorRoleEvenForOrgAdmin(): void
    {
        $org = $this->createOrganization(1);
        $project = $this->createProject(11, $org);
        $orgAdmin = $this->createUser(10, 'org-admin@example.com', 'Org Admin');
        $creator = $this->createUser(42, 'creator@example.com', 'Creator');
        $membership = $this->createProjectMember(101, $project, $creator, $this->createRole('ADMIN'));

        $processor = $this->createUpdateProcessor($orgAdmin, $this->createRole('CREATOR'));

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($membership, new Patch());
    }

    public function testUpdateProcessorRejectsAssigningCreatorRole(): void
    {
        $org = $this->createOrganization(1);
        $project = $this->createProject(11, $org);
        $admin = $this->createUser(10, 'admin@example.com', 'Admin');
        $dev = $this->createUser(42, 'dev@example.com', 'Dev');
        $membership = $this->createProjectMember(101, $project, $dev, $this->createRole('CREATOR'));

        $processor = $this->createUpdateProcessor($admin, $this->createRole('DEVELOPER'));

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($membership, new Patch());
    }

    public function testUpdateProcessorAllowsUpdatingAnotherNonCreatorMember(): void
    {
        $org = $this->createOrganization(1);
        $project = $this->createProject(11, $org);
        $admin = $this->createUser(10, 'admin@example.com', 'Admin');
        $dev = $this->createUser(42, 'dev@example.com', 'Dev');
        $membership = $this->createProjectMember(101, $project, $dev, $this->createRole('VIEWER'));

        $processor = $this->createUpdateProcessor($admin, $this->createRole('DEVELOPER'));

        $result = $processor->process($membership, new Patch());
        self::assertSame($membership, $result);
        self::assertSame('VIEWER', $result->getRole()?->getValue());
    }

    public function testDeleteProcessorRejectsSelfRemoval(): void
    {
        $org = $this->createOrganization(1);
        $project = $this->createProject(11, $org);
        $admin = $this->createUser(42, 'admin@example.com', 'Admin');
        $membership = $this->createProjectMember(101, $project, $admin, $this->createRole('ADMIN'));

        $processor = $this->createDeleteProcessor($admin);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($membership, new Delete());
    }

    public function testDeleteProcessorRejectsRemovingCreator(): void
    {
        $org = $this->createOrganization(1);
        $project = $this->createProject(11, $org);
        $admin = $this->createUser(10, 'admin@example.com', 'Admin');
        $creator = $this->createUser(42, 'creator@example.com', 'Creator');
        $membership = $this->createProjectMember(101, $project, $creator, $this->createRole('CREATOR'));

        $processor = $this->createDeleteProcessor($admin);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($membership, new Delete());
    }

    public function testDeleteProcessorAllowsRemovingAnotherNonCreatorMember(): void
    {
        $org = $this->createOrganization(1);
        $project = $this->createProject(11, $org);
        $admin = $this->createUser(10, 'admin@example.com', 'Admin');
        $dev = $this->createUser(42, 'dev@example.com', 'Dev');
        $membership = $this->createProjectMember(101, $project, $dev, $this->createRole('DEVELOPER'));

        $objectManager = $this->createMock(ObjectManager::class);
        $objectManager->expects(self::once())->method('remove')->with($membership);
        $objectManager->expects(self::once())->method('flush');

        $processor = $this->createDeleteProcessor($admin, $objectManager);
        $processor->process($membership, new Delete());
    }

    private function createUpdateProcessor(User $currentUser, ProjectRole $originalRole, bool $isOrgAdmin = true): ProjectMemberUpdateProcessor
    {
        $persistProcessor = $this->createStub(ProcessorInterface::class);
        $persistProcessor->method('process')->willReturnArgument(0);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($currentUser);
        $security->method('isGranted')->willReturnCallback(
            static fn(string $attribute): bool => $attribute === 'ORGANIZATION_ADMIN' ? $isOrgAdmin : true
        );

        $unitOfWork = $this->createStub(UnitOfWork::class);
        $unitOfWork->method('getOriginalEntityData')->willReturn(['role' => $originalRole]);

        $entityManager = $this->createStub(EntityManagerInterface::class);
        $entityManager->method('getUnitOfWork')->willReturn($unitOfWork);

        $hub = $this->createStub(HubInterface::class);
        $hub->method('publish')->willReturn('urn:uuid:project-member-update');

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{}');

        $roleCache = new RoleCacheService(
            new ArrayAdapter(),
            $this->createStub(OrganizationMemberRepository::class),
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class)
        );
        $orgAssociationChecker = new OrganizationAssociationChecker(
            $this->createStub(OrganizationRepository::class),
            $this->createStub(OrganizationRoleRepository::class),
            $roleCache,
            new NullLogger()
        );

        return new ProjectMemberUpdateProcessor(
            $persistProcessor,
            $security,
            $orgAssociationChecker,
            $entityManager,
            new NullLogger(),
            $hub,
            $serializer
        );
    }

    private function createDeleteProcessor(User $currentUser, ?ObjectManager $objectManager = null): ProjectMemberDeleteProcessor
    {
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager ?? $this->createStub(ObjectManager::class));

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($currentUser);

        $hub = $this->createStub(HubInterface::class);
        $hub->method('publish')->willReturn('urn:uuid:project-member-delete');

        return new ProjectMemberDeleteProcessor(
            new RemoveProcessor($managerRegistry),
            $security,
            $hub
        );
    }

    private function createOrganization(int $id): Organization
    {
        $org = new Organization();
        (new ReflectionProperty($org, 'id'))->setValue($org, $id);
        $org->setName('Acme Engineering');

        return $org;
    }

    private function createProject(int $id, Organization $org): Project
    {
        $project = new Project();
        (new ReflectionProperty($project, 'id'))->setValue($project, $id);
        $project->setName('Web Platform');
        $project->setOrganization($org);

        return $project;
    }

    private function createUser(int $id, string $email, string $username): User
    {
        $user = new User();
        (new ReflectionProperty($user, 'id'))->setValue($user, $id);
        $user->setEmail($email);
        $user->setUsername($username);

        return $user;
    }

    private function createRole(string $value): ProjectRole
    {
        $role = new ProjectRole();
        (new ReflectionProperty($role, 'id'))->setValue($role, match ($value) {
            'CREATOR' => 1,
            'ADMIN' => 2,
            'PRODUCT_OWNER' => 3,
            'SCRUM_MASTER' => 4,
            'DEVELOPER' => 5,
            default => 6,
        });
        $role->setValue($value);

        return $role;
    }

    private function createProjectMember(int $id, Project $project, User $user, ProjectRole $role): ProjectMember
    {
        $membership = new ProjectMember();
        (new ReflectionProperty($membership, 'id'))->setValue($membership, $id);
        $membership->setProject($project);
        $membership->setMember($user);
        $membership->setRole($role);
        (new ReflectionProperty($membership, 'joinedAt'))->setValue($membership, new DateTimeImmutable('2026-10-01T10:00:00Z'));

        return $membership;
    }
}
