<?php

namespace App\Tests\State\OrganizationInvitation;

use ApiPlatform\Metadata\Get;
use ApiPlatform\Validator\Exception\ValidationException;
use App\Entity\Organization;
use App\Entity\OrganizationInvitation;
use App\Entity\OrganizationMember;
use App\Entity\User;
use App\Repository\OrganizationInvitationRepository;
use App\Repository\OrganizationMemberRepository;
use App\Service\Organization\InvitationCodeGenerator;
use App\State\OrganizationInvitation\OrganizationInvitationPreviewProvider;
use App\Util\UtcDateTime;
use DateTimeImmutable;
use PHPUnit\Framework\TestCase;
use ReflectionClass;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\LimiterInterface;
use Symfony\Component\RateLimiter\RateLimit;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

final class OrganizationInvitationPreviewProviderTest extends TestCase
{
    public function testProvideNormalizesCodeAndReturnsPrivacySafeOrganizationPreview(): void
    {
        $user = $this->createUserWithId(20);
        $organization = $this->createOrganizationWithId(7, 'Design Guild');
        $invitation = (new OrganizationInvitation())
            ->setOrganization($organization)
            ->setCode('K7M4P9Q2R8W3')
            ->setExpiresAt(new DateTimeImmutable('2099-12-01T14:00:00+02:00'));

        $inviteRepo = $this->createMock(OrganizationInvitationRepository::class);
        $inviteRepo->expects($this->once())
            ->method('findOneByCode')
            ->with('K7M4P9Q2R8W3')
            ->willReturn($invitation);

        $memberRepo = $this->createMock(OrganizationMemberRepository::class);
        $memberRepo->method('findOneBy')->willReturn(null);

        $security = $this->createMock(Security::class);
        $security->method('getUser')->willReturn($user);

        $provider = new OrganizationInvitationPreviewProvider(
            $inviteRepo,
            $memberRepo,
            new InvitationCodeGenerator(),
            $security,
            $this->createRateLimiterFactory(true),
        );

        $preview = $provider->provide(new Get(), ['code' => 'k7m4-p9q2-r8w3']);

        $this->assertSame('K7M4P9Q2R8W3', $preview->code);
        $this->assertSame(7, $preview->organizationId);
        $this->assertSame('Design Guild', $preview->organizationName);
        $this->assertSame(OrganizationInvitation::STATUS_VALID, $preview->status);
        $this->assertFalse($preview->alreadyMember);
        $this->assertFalse($preview->isBlocked);
        $this->assertSame('UTC', $preview->expiresAt?->getTimezone()->getName());
        $this->assertSame('2099-12-01T12:00:00Z', $preview->expiresAt?->format('Y-m-d\TH:i:s\Z'));
    }

    public function testProvideMarksAlreadyMemberAndThrowsOnRateLimitExceeded(): void
    {
        $user = $this->createUserWithId(20);
        $organization = $this->createOrganizationWithId(7, 'Design Guild');
        $invitation = (new OrganizationInvitation())
            ->setOrganization($organization)
            ->setCode('K7M4P9Q2R8W3')
            ->setExpiresAt(new DateTimeImmutable('2099-12-01T14:00:00+02:00'));
        $membership = (new OrganizationMember())
            ->setOrganization($organization)
            ->setMember($user)
            ->setIsBlocked(false);

        $inviteRepo = $this->createMock(OrganizationInvitationRepository::class);
        $inviteRepo->method('findOneByCode')->willReturn($invitation);

        $memberRepo = $this->createMock(OrganizationMemberRepository::class);
        $memberRepo->method('findOneBy')->willReturn($membership);

        $security = $this->createMock(Security::class);
        $security->method('getUser')->willReturn($user);

        $provider = new OrganizationInvitationPreviewProvider(
            $inviteRepo,
            $memberRepo,
            new InvitationCodeGenerator(),
            $security,
            $this->createRateLimiterFactory(true),
        );

        $preview = $provider->provide(new Get(), ['code' => 'K7M4P9Q2R8W3']);
        $this->assertTrue($preview->alreadyMember);

        $rateLimitedProvider = new OrganizationInvitationPreviewProvider(
            $inviteRepo,
            $memberRepo,
            new InvitationCodeGenerator(),
            $security,
            $this->createRateLimiterFactory(false),
        );

        $this->expectException(TooManyRequestsHttpException::class);
        $rateLimitedProvider->provide(new Get(), ['code' => 'K7M4P9Q2R8W3']);
    }

    public function testProvideRejectsExpiredRevokedAndMaxUsesInvitationsWithoutCheckingMembership(): void
    {
        $user = $this->createUserWithId(20);
        $organization = $this->createOrganizationWithId(7, 'Design Guild');

        $cases = [
            'expired' => [
                (new OrganizationInvitation())
                    ->setOrganization($organization)
                    ->setCode('EXPIRED00001')
                    ->setExpiresAt(new DateTimeImmutable('2000-01-01T00:00:00Z')),
                OrganizationInvitation::ERROR_CODE_EXPIRED,
            ],
            'revoked' => [
                (new OrganizationInvitation())
                    ->setOrganization($organization)
                    ->setCode('REVOKED00001')
                    ->setIsRevoked(true),
                OrganizationInvitation::ERROR_CODE_REVOKED,
            ],
            'max_uses_reached' => [
                (new OrganizationInvitation())
                    ->setOrganization($organization)
                    ->setCode('MAXUSES00001')
                    ->setMaxUses(2)
                    ->setUsesCount(2),
                OrganizationInvitation::ERROR_CODE_MAX_USES_REACHED,
            ],
        ];

        $security = $this->createMock(Security::class);
        $security->method('getUser')->willReturn($user);

        foreach ($cases as $label => [$invitation, $expectedErrorCode]) {
            $inviteRepo = $this->createMock(OrganizationInvitationRepository::class);
            $inviteRepo->method('findOneByCode')->willReturn($invitation);

            $memberRepo = $this->createMock(OrganizationMemberRepository::class);
            $memberRepo->expects($this->never())->method('findOneBy');

            $provider = new OrganizationInvitationPreviewProvider(
                $inviteRepo,
                $memberRepo,
                new InvitationCodeGenerator(),
                $security,
                $this->createRateLimiterFactory(true),
            );

            try {
                $provider->provide(new Get(), ['code' => $invitation->getCode()]);
                $this->fail(sprintf('Expected ValidationException for %s invitation.', $label));
            } catch (ValidationException $exception) {
                $violations = $exception->getConstraintViolationList();
                $this->assertCount(1, $violations, sprintf('Expected 1 violation for %s invitation.', $label));
                $this->assertSame($expectedErrorCode, $violations->get(0)->getCode());
                $this->assertSame('code', $violations->get(0)->getPropertyPath());
            }
        }
    }

    private function createRateLimiterFactory(bool $accepted): RateLimiterFactoryInterface
    {
        $rateLimit = new RateLimit(
            availableTokens: $accepted ? 19 : 0,
            retryAfter: UtcDateTime::now()->modify('+60 seconds'),
            accepted: $accepted,
            limit: 20,
        );

        $limiter = $this->createMock(LimiterInterface::class);
        $limiter->method('consume')->willReturn($rateLimit);

        $factory = $this->createMock(RateLimiterFactoryInterface::class);
        $factory->method('create')->willReturn($limiter);

        return $factory;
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
