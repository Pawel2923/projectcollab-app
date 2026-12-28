<?php

namespace App\Tests\State\OrganizationInvitation;

use ApiPlatform\Metadata\Post;
use ApiPlatform\Validator\Exception\ValidationException;
use App\DTO\OrganizationInvitation\AcceptOrganizationInvitationInput;
use App\Entity\Chat;
use App\Entity\ChatMember;
use App\Entity\ChatRole;
use App\Entity\Organization;
use App\Entity\OrganizationInvitation;
use App\Entity\OrganizationMember;
use App\Entity\OrganizationRole;
use App\Entity\User;
use App\Repository\ChatMemberRepository;
use App\Repository\ChatRepository;
use App\Repository\ChatRoleRepository;
use App\Repository\OrganizationInvitationRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\OrganizationRoleRepository;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\Organization\InvitationCodeGenerator;
use App\Service\RoleCacheService;
use App\Repository\ProjectMemberRepository;
use App\State\OrganizationInvitation\OrganizationInvitationAcceptProcessor;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;
use ReflectionClass;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\RateLimiter\LimiterInterface;
use Symfony\Component\RateLimiter\RateLimit;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Serializer\SerializerInterface;
use Symfony\Contracts\Cache\CacheInterface;

final class OrganizationInvitationAcceptProcessorTest extends TestCase
{
    public function testAcceptCreatesMembershipAddsToGeneralChatIncrementsUsesAndInvalidatesCache(): void
    {
        $inviter = $this->createUserWithId(1);
        $invitee = $this->createUserWithId(2);
        $organization = $this->createOrganizationWithId(9, 'Core Platform');

        $invitation = (new OrganizationInvitation())
            ->setOrganization($organization)
            ->setCode('K7M4P9Q2R8W3')
            ->setCreatedBy($inviter)
            ->setMaxUses(5)
            ->setUsesCount(2);

        $orgRole = (new OrganizationRole())->setValue('MEMBER');
        $generalChat = (new Chat())->setName('Ogólny')->setType(Chat::TYPE_GENERAL)->setOrganization($organization);
        $chatRole = (new ChatRole())->setValue('MEMBER');

        $persisted = [];
        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('wrapInTransaction')->willReturnCallback(static fn (callable $cb) => $cb());
        $em->method('persist')->willReturnCallback(static function (object $entity) use (&$persisted): void {
            $persisted[] = $entity;
        });
        $em->expects($this->once())->method('flush');

        $inviteRepo = $this->createMock(OrganizationInvitationRepository::class);
        $inviteRepo->expects($this->once())
            ->method('findOneByCodeForUpdate')
            ->with('K7M4P9Q2R8W3')
            ->willReturn($invitation);

        $memberRepo = $this->createStub(OrganizationMemberRepository::class);
        $memberRepo->method('findOneBy')->willReturn(null);

        $orgRoleRepo = $this->createStub(OrganizationRoleRepository::class);
        $orgRoleRepo->method('findBy')->willReturn([$orgRole]);

        $chatRepo = $this->createStub(ChatRepository::class);
        $chatRepo->method('findBy')->willReturn([$generalChat]);

        $chatMemberRepo = $this->createStub(ChatMemberRepository::class);
        $chatMemberRepo->method('findOneBy')->willReturn(null);

        $chatRoleRepo = $this->createStub(ChatRoleRepository::class);
        $chatRoleRepo->method('findBy')->willReturn([$chatRole]);

        $cache = $this->createMock(CacheInterface::class);
        $cache->expects($this->once())->method('delete')->with('user_memberships_2')->willReturn(true);
        $roleCache = new RoleCacheService(
            $cache,
            $memberRepo,
            $this->createStub(ProjectMemberRepository::class),
            $chatMemberRepo,
        );

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($invitee);

        $publisher = $this->createMock(MercureTopicPublisherInterface::class);
        $publisher->expects($this->exactly(2))->method('publishToOrganizationMembers');

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{}');

        $processor = new OrganizationInvitationAcceptProcessor(
            $em,
            $inviteRepo,
            $memberRepo,
            $orgRoleRepo,
            $chatRepo,
            $chatMemberRepo,
            $chatRoleRepo,
            new InvitationCodeGenerator(),
            $roleCache,
            $security,
            $publisher,
            $serializer,
            $this->createAcceptedRateLimiter(),
        );

        $input = new AcceptOrganizationInvitationInput();
        $input->code = 'k7m4-p9q2-r8w3';

        $output = $processor->process($input, new Post());

        $this->assertSame(9, $output->organizationId);
        $this->assertSame('Core Platform', $output->organizationName);
        $this->assertSame(3, $invitation->getUsesCount());
        $this->assertCount(2, $persisted);
        $this->assertInstanceOf(OrganizationMember::class, $persisted[0]);
        $this->assertSame($inviter, $persisted[0]->getInvitedBy());
        $this->assertInstanceOf(ChatMember::class, $persisted[1]);
    }

    public function testAcceptRejectsExhaustedInvitationWithMachineReadableCode(): void
    {
        $invitee = $this->createUserWithId(2);
        $organization = $this->createOrganizationWithId(9, 'Core Platform');

        $invitation = (new OrganizationInvitation())
            ->setOrganization($organization)
            ->setCode('K7M4P9Q2R8W3')
            ->setMaxUses(1)
            ->setUsesCount(1);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('wrapInTransaction')->willReturnCallback(static fn (callable $cb) => $cb());

        $inviteRepo = $this->createStub(OrganizationInvitationRepository::class);
        $inviteRepo->method('findOneByCodeForUpdate')->willReturn($invitation);

        $memberRepo = $this->createStub(OrganizationMemberRepository::class);
        $memberRepo->method('findOneBy')->willReturn(null);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($invitee);

        $processor = new OrganizationInvitationAcceptProcessor(
            $em,
            $inviteRepo,
            $memberRepo,
            $this->createStub(OrganizationRoleRepository::class),
            $this->createStub(ChatRepository::class),
            $this->createStub(ChatMemberRepository::class),
            $this->createStub(ChatRoleRepository::class),
            new InvitationCodeGenerator(),
            new RoleCacheService(
                $this->createStub(CacheInterface::class),
                $memberRepo,
                $this->createStub(ProjectMemberRepository::class),
                $this->createStub(ChatMemberRepository::class),
            ),
            $security,
            $this->createStub(MercureTopicPublisherInterface::class),
            $this->createStub(SerializerInterface::class),
            $this->createAcceptedRateLimiter(),
        );

        $input = new AcceptOrganizationInvitationInput();
        $input->code = 'K7M4P9Q2R8W3';

        try {
            $processor->process($input, new Post());
            $this->fail('Expected ValidationException was not thrown.');
        } catch (ValidationException $e) {
            $violations = $e->getConstraintViolationList();
            $this->assertCount(1, $violations);
            $this->assertSame(OrganizationInvitation::ERROR_CODE_MAX_USES_REACHED, $violations[0]->getCode());
        }
    }

    private function createAcceptedRateLimiter(): RateLimiterFactoryInterface
    {
        $rateLimit = new RateLimit(19, UtcDateTime::now()->modify('+60 seconds'), true, 20);
        $limiter = $this->createStub(LimiterInterface::class);
        $limiter->method('consume')->willReturn($rateLimit);
        $factory = $this->createStub(RateLimiterFactoryInterface::class);
        $factory->method('create')->willReturn($limiter);

        return $factory;
    }

    private function createUserWithId(int $id): User
    {
        $user = (new User())->setEmail("user{$id}@example.com");
        $prop = (new ReflectionClass(User::class))->getProperty('id');
        $prop->setValue($user, $id);

        return $user;
    }

    private function createOrganizationWithId(int $id, string $name): Organization
    {
        $org = (new Organization())->setName($name);
        $prop = (new ReflectionClass(Organization::class))->getProperty('id');
        $prop->setValue($org, $id);

        return $org;
    }
}
