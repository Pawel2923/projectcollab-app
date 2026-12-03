<?php

namespace App\Tests\State\OrganizationInvitation;

use ApiPlatform\Metadata\Post;
use App\DTO\OrganizationInvitation\CreateOrganizationInvitationInput;
use App\Entity\Organization;
use App\Entity\User;
use App\Repository\OrganizationInvitationRepository;
use App\Repository\OrganizationRepository;
use App\Service\Organization\InvitationCodeGenerator;
use App\State\OrganizationInvitation\OrganizationInvitationCreateProcessor;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;
use ReflectionClass;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class OrganizationInvitationCreateProcessorTest extends TestCase
{
    public function testProcessDeniesNonAdminMembers(): void
    {
        $user = $this->createUserWithId(10);
        $organization = $this->createOrganizationWithId(5, 'Team Alpha');

        $orgRepo = $this->createMock(OrganizationRepository::class);
        $orgRepo->method('find')->with(5)->willReturn($organization);

        $security = $this->createMock(Security::class);
        $security->method('getUser')->willReturn($user);
        $security->method('isGranted')->with('ORGANIZATION_ADMIN', $organization)->willReturn(false);

        $processor = new OrganizationInvitationCreateProcessor(
            $this->createMock(EntityManagerInterface::class),
            $orgRepo,
            $this->createMock(OrganizationInvitationRepository::class),
            new InvitationCodeGenerator(),
            $security,
        );

        $input = new CreateOrganizationInvitationInput();
        $input->organizationId = 5;

        $this->expectException(AccessDeniedHttpException::class);
        $processor->process($input, new Post());
    }

    public function testProcessThrowsNotFoundForArchivedOrganization(): void
    {
        $user = $this->createUserWithId(10);
        $organization = $this->createOrganizationWithId(5, 'Archived Org')->setIsArchived(true);

        $orgRepo = $this->createMock(OrganizationRepository::class);
        $orgRepo->method('find')->with(5)->willReturn($organization);

        $security = $this->createMock(Security::class);
        $security->method('getUser')->willReturn($user);

        $processor = new OrganizationInvitationCreateProcessor(
            $this->createMock(EntityManagerInterface::class),
            $orgRepo,
            $this->createMock(OrganizationInvitationRepository::class),
            new InvitationCodeGenerator(),
            $security,
        );

        $input = new CreateOrganizationInvitationInput();
        $input->organizationId = 5;

        $this->expectException(NotFoundHttpException::class);
        $processor->process($input, new Post());
    }

    public function testProcessCreatesConfigurableInvitationForOrganizationAdmin(): void
    {
        $user = $this->createUserWithId(10);
        $organization = $this->createOrganizationWithId(5, 'Team Alpha');

        $orgRepo = $this->createMock(OrganizationRepository::class);
        $orgRepo->method('find')->with(5)->willReturn($organization);

        $inviteRepo = $this->createMock(OrganizationInvitationRepository::class);
        $inviteRepo->method('findOneByCode')->willReturn(null);

        $security = $this->createMock(Security::class);
        $security->method('getUser')->willReturn($user);
        $security->method('isGranted')->with('ORGANIZATION_ADMIN', $organization)->willReturn(true);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects($this->once())->method('persist');
        $em->expects($this->once())->method('flush');

        $processor = new OrganizationInvitationCreateProcessor(
            $em,
            $orgRepo,
            $inviteRepo,
            new InvitationCodeGenerator(),
            $security,
        );

        $input = new CreateOrganizationInvitationInput();
        $input->organizationId = 5;
        $input->expiresInHours = 24;
        $input->maxUses = 10;

        $invitation = $processor->process($input, new Post());

        $this->assertSame(5, $invitation->getOrganizationId());
        $this->assertSame(12, strlen($invitation->getCode()));
        $this->assertSame(10, $invitation->getMaxUses());
        $this->assertSame(0, $invitation->getUsesCount());
        $this->assertFalse($invitation->isRevoked());
        $this->assertNotNull($invitation->getCreatedAt());
        $this->assertSame('UTC', $invitation->getCreatedAt()->getTimezone()->getName());
        $this->assertNotNull($invitation->getExpiresAt());
        $this->assertSame('UTC', $invitation->getExpiresAt()->getTimezone()->getName());
        $this->assertSame(
            24 * 3600,
            $invitation->getExpiresAt()->getTimestamp() - $invitation->getCreatedAt()->getTimestamp(),
        );
        $this->assertSame($user, $invitation->getCreatedBy());
    }

    private function createUserWithId(int $id): User
    {
        $user = (new User())->setEmail("user{$id}@example.com");
        $prop = (new ReflectionClass(User::class))->getProperty('id');
        $prop->setAccessible(true);
        $prop->setValue($user, $id);

        return $user;
    }

    private function createOrganizationWithId(int $id, string $name): Organization
    {
        $org = (new Organization())->setName($name);
        $prop = (new ReflectionClass(Organization::class))->getProperty('id');
        $prop->setAccessible(true);
        $prop->setValue($org, $id);

        return $org;
    }
}
