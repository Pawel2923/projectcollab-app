<?php

namespace App\Tests\Service\Auth;

use App\DTO\Auth\OAuthUserdata;
use App\Entity\User;
use App\Entity\UserOAuth;
use App\Exception\OAuthException;
use App\Repository\UserOAuthRepository;
use App\Repository\UserRepository;
use App\Security\OAuth\OAuthExchangedIdentity;
use App\Service\Auth\OAuthUserResolver;
use Doctrine\ORM\EntityManagerInterface;
use League\OAuth2\Client\Provider\ResourceOwnerInterface;
use PHPUnit\Framework\TestCase;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

final class OAuthUserResolverTest extends TestCase
{
    private function createIdentity(
        string $id = 'google-sub-123',
        ?string $email = 'alice@example.com',
        ?string $name = 'Alice Example',
        bool $isEmailVerified = true,
        string $accessToken = 'new-access-token',
        ?string $refreshToken = 'new-refresh-token',
        ?int $expiresAt = 1_800_000_000,
    ): OAuthExchangedIdentity {
        $owner = new class($id, $email, $name) implements ResourceOwnerInterface {
            public function __construct(
                private readonly string $id,
                private readonly ?string $email,
                private readonly ?string $name,
            ) {
            }

            public function getId(): string
            {
                return $this->id;
            }

            public function toArray(): array
            {
                return array_filter([
                    'sub' => $this->id,
                    'email' => $this->email,
                    'name' => $this->name,
                ], static fn ($value) => $value !== null);
            }
        };

        return new OAuthExchangedIdentity(
            userData: new OAuthUserdata()->fromResourceOwner($owner),
            isEmailVerified: $isEmailVerified,
            accessToken: $accessToken,
            refreshToken: $refreshToken,
            expiresAt: $expiresAt,
        );
    }

    public function testCreatesVerifiedUserAndUserOAuthForNewIdentity(): void
    {
        $persisted = [];
        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::exactly(2))
            ->method('persist')
            ->willReturnCallback(static function (object $entity) use (&$persisted): void {
                $persisted[] = $entity;
            });
        $em->expects(self::once())->method('flush');

        $userRepo = $this->createStub(UserRepository::class);
        $userRepo->method('findOneBy')->willReturn(null);

        $oauthRepo = $this->createStub(UserOAuthRepository::class);
        $oauthRepo->method('findOneBy')->willReturn(null);

        $hasher = $this->createStub(UserPasswordHasherInterface::class);
        $hasher->method('hashPassword')->willReturn('hashed-random-password');

        $resolver = new OAuthUserResolver($em, $userRepo, $oauthRepo, $hasher);
        $user = $resolver->resolveUser('google', $this->createIdentity());

        self::assertSame('alice@example.com', $user->getEmail());
        self::assertSame('Alice Example', $user->getUsername());
        self::assertTrue($user->isVerified());
        self::assertSame('hashed-random-password', $user->getPassword());

        self::assertCount(2, $persisted);
        self::assertInstanceOf(UserOAuth::class, $persisted[1]);
        self::assertSame('google', $persisted[1]->getProvider());
        self::assertSame('google-sub-123', $persisted[1]->getProviderId());
        self::assertSame('new-access-token', $persisted[1]->getAccessToken());
        self::assertSame('new-refresh-token', $persisted[1]->getRefreshToken());
    }

    public function testUpdatesExistingUserOAuthWithoutWipingRefreshTokenWhenOmitted(): void
    {
        $existingUser = new User();
        $existingUser->setEmail('alice@example.com');
        $existingUser->setUsername('alice');
        $existingUser->setIsVerified(false);

        $existingOAuth = new UserOAuth();
        $existingOAuth->setProvider('google');
        $existingOAuth->setProviderId('google-sub-123');
        $existingOAuth->setUser($existingUser);
        $existingOAuth->setAccessToken('old-access');
        $existingOAuth->setRefreshToken('preserved-refresh-token');

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::never())->method('persist');
        $em->expects(self::once())->method('flush');

        $userRepo = $this->createStub(UserRepository::class);
        $oauthRepo = $this->createStub(UserOAuthRepository::class);
        $oauthRepo->method('findOneBy')->willReturn($existingOAuth);

        $hasher = $this->createStub(UserPasswordHasherInterface::class);

        $resolver = new OAuthUserResolver($em, $userRepo, $oauthRepo, $hasher);
        $user = $resolver->resolveUser('google', $this->createIdentity(refreshToken: null));

        self::assertSame($existingUser, $user);
        self::assertTrue($user->isVerified());
        self::assertSame('new-access-token', $existingOAuth->getAccessToken());
        self::assertSame('preserved-refresh-token', $existingOAuth->getRefreshToken());
    }

    public function testLinksExistingLocalUserWhenProviderEmailIsVerified(): void
    {
        $existingUser = new User();
        $existingUser->setEmail('alice@example.com');
        $existingUser->setIsVerified(false);

        $persisted = [];
        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())
            ->method('persist')
            ->willReturnCallback(static function (object $entity) use (&$persisted): void {
                $persisted[] = $entity;
            });
        $em->expects(self::once())->method('flush');

        $userRepo = $this->createStub(UserRepository::class);
        $userRepo->method('findOneBy')->willReturn($existingUser);

        $oauthRepo = $this->createStub(UserOAuthRepository::class);
        $oauthRepo->method('findOneBy')->willReturn(null);

        $hasher = $this->createStub(UserPasswordHasherInterface::class);

        $resolver = new OAuthUserResolver($em, $userRepo, $oauthRepo, $hasher);
        $user = $resolver->resolveUser('google', $this->createIdentity(name: null));

        self::assertSame($existingUser, $user);
        self::assertTrue($user->isVerified());
        self::assertSame('alice', $user->getUsername());
        self::assertCount(1, $persisted);
        self::assertInstanceOf(UserOAuth::class, $persisted[0]);
        self::assertSame($existingUser, $persisted[0]->getUser());
    }

    public function testRejectsUnverifiedProviderEmail(): void
    {
        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::never())->method('flush');

        $resolver = new OAuthUserResolver(
            $em,
            $this->createStub(UserRepository::class),
            $this->createStub(UserOAuthRepository::class),
            $this->createStub(UserPasswordHasherInterface::class),
        );

        try {
            $resolver->resolveUser('google', $this->createIdentity(isEmailVerified: false));
            self::fail('Expected OAuthException to be thrown');
        } catch (OAuthException $exception) {
            self::assertSame(OAuthException::ERROR_ACCESS_DENIED, $exception->getErrorCode());
        }
    }
}
