<?php

declare(strict_types=1);

namespace App\Tests\State\OrganizationMember;

use ApiPlatform\Doctrine\Common\State\RemoveProcessor;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\OrganizationRole;
use App\Entity\User;
use App\State\OrganizationMember\OrganizationMemberDeleteProcessor;
use App\State\OrganizationMember\OrganizationMemberUpdateProcessor;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\UnitOfWork;
use Doctrine\Persistence\ManagerRegistry;
use Doctrine\Persistence\ObjectManager;
use PHPUnit\Framework\TestCase;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Serializer\SerializerInterface;

final class OrganizationMemberProcessorsTest extends TestCase
{
    public function testUpdateProcessorRejectsSelfRoleChange(): void
    {
        $org = $this->createOrganization(1);
        $admin = $this->createUser(42, 'admin@example.com');
        $membership = $this->createOrgMember(101, $org, $admin, $this->createRole('MEMBER'));

        $processor = $this->createUpdateProcessor($admin, $this->createRole('ADMIN'));

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($membership, new Patch());
    }

    public function testUpdateProcessorRejectsChangingCreatorRole(): void
    {
        $org = $this->createOrganization(1);
        $admin = $this->createUser(10, 'admin@example.com');
        $creator = $this->createUser(42, 'creator@example.com');
        $membership = $this->createOrgMember(101, $org, $creator, $this->createRole('ADMIN'));

        $processor = $this->createUpdateProcessor($admin, $this->createRole('CREATOR'));

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($membership, new Patch());
    }

    public function testUpdateProcessorRejectsAssigningCreatorRole(): void
    {
        $org = $this->createOrganization(1);
        $admin = $this->createUser(10, 'admin@example.com');
        $member = $this->createUser(42, 'member@example.com');
        $membership = $this->createOrgMember(101, $org, $member, $this->createRole('CREATOR'));

        $processor = $this->createUpdateProcessor($admin, $this->createRole('MEMBER'));

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($membership, new Patch());
    }

    public function testUpdateProcessorAllowsChangingAnotherNonCreatorMember(): void
    {
        $org = $this->createOrganization(1);
        $admin = $this->createUser(10, 'admin@example.com');
        $member = $this->createUser(42, 'member@example.com');
        $membership = $this->createOrgMember(101, $org, $member, $this->createRole('ADMIN'));

        $processor = $this->createUpdateProcessor($admin, $this->createRole('MEMBER'));

        $result = $processor->process($membership, new Patch());
        self::assertSame($membership, $result);
        self::assertSame('ADMIN', $result->getRole()?->getValue());
    }

    public function testDeleteProcessorRejectsSelfRemoval(): void
    {
        $org = $this->createOrganization(1);
        $admin = $this->createUser(42, 'admin@example.com');
        $membership = $this->createOrgMember(101, $org, $admin, $this->createRole('ADMIN'));

        $processor = $this->createDeleteProcessor($admin);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($membership, new Delete());
    }

    public function testDeleteProcessorRejectsRemovingCreator(): void
    {
        $org = $this->createOrganization(1);
        $admin = $this->createUser(10, 'admin@example.com');
        $creator = $this->createUser(42, 'creator@example.com');
        $membership = $this->createOrgMember(101, $org, $creator, $this->createRole('CREATOR'));

        $processor = $this->createDeleteProcessor($admin);

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($membership, new Delete());
    }

    public function testDeleteProcessorAllowsRemovingAnotherNonCreatorMember(): void
    {
        $org = $this->createOrganization(1);
        $admin = $this->createUser(10, 'admin@example.com');
        $member = $this->createUser(42, 'member@example.com');
        $membership = $this->createOrgMember(101, $org, $member, $this->createRole('MEMBER'));

        $objectManager = $this->createMock(ObjectManager::class);
        $objectManager->expects(self::once())->method('remove')->with($membership);
        $objectManager->expects(self::once())->method('flush');

        $processor = $this->createDeleteProcessor($admin, $objectManager);
        $processor->process($membership, new Delete());
    }

    private function createUpdateProcessor(User $currentUser, OrganizationRole $originalRole): OrganizationMemberUpdateProcessor
    {
        $persistProcessor = $this->createStub(ProcessorInterface::class);
        $persistProcessor->method('process')->willReturnArgument(0);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($currentUser);
        $security->method('isGranted')->willReturn(true);

        $unitOfWork = $this->createStub(UnitOfWork::class);
        $unitOfWork->method('getOriginalEntityData')->willReturn(['role' => $originalRole]);

        $entityManager = $this->createStub(EntityManagerInterface::class);
        $entityManager->method('getUnitOfWork')->willReturn($unitOfWork);

        $hub = $this->createStub(HubInterface::class);
        $hub->method('publish')->willReturn('urn:uuid:org-member-update');

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{}');

        return new OrganizationMemberUpdateProcessor(
            $persistProcessor,
            $security,
            $entityManager,
            $hub,
            $serializer
        );
    }

    private function createDeleteProcessor(User $currentUser, ?ObjectManager $objectManager = null): OrganizationMemberDeleteProcessor
    {
        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($objectManager ?? $this->createStub(ObjectManager::class));

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($currentUser);

        $hub = $this->createStub(HubInterface::class);
        $hub->method('publish')->willReturn('urn:uuid:org-member-delete');

        return new OrganizationMemberDeleteProcessor(
            new RemoveProcessor($managerRegistry),
            $security,
            $hub
        );
    }

    private function createOrganization(int $id): Organization
    {
        $org = new Organization();
        (new ReflectionProperty($org, 'id'))->setValue($org, $id);

        return $org;
    }

    private function createUser(int $id, string $email): User
    {
        $user = new User();
        (new ReflectionProperty($user, 'id'))->setValue($user, $id);
        $user->setEmail($email);

        return $user;
    }

    private function createRole(string $value): OrganizationRole
    {
        $role = new OrganizationRole();
        $role->setValue($value);

        return $role;
    }

    private function createOrgMember(int $id, Organization $org, User $user, OrganizationRole $role): OrganizationMember
    {
        $membership = new OrganizationMember();
        (new ReflectionProperty($membership, 'id'))->setValue($membership, $id);
        $membership->setOrganization($org);
        $membership->setMember($user);
        $membership->setRole($role);
        $membership->setIsBlocked(false);

        return $membership;
    }
}
