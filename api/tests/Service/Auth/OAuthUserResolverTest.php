<?php

namespace App\Tests\Service\Auth;

use App\DTO\Auth\OAuthUserdata;
use App\Entity\RefreshToken;
use App\Entity\ResetPasswordRequest;
use App\Entity\User;
use App\Entity\UserOAuth;
use App\Exception\OAuthException;
use App\Repository\UserOAuthRepository;
use App\Repository\UserRepository;
use App\Security\OAuth\OAuthExchangedIdentity;
use App\Service\Auth\OAuthUserResolver;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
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
        self::assertFalse($user->hasPassword());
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

    public function testLinksExistingUnverifiedLocalUserRotatesPasswordAndRevokesTokens(): void
    {
        $existingUser = new User();
        $existingUser->setEmail('alice@example.com');
        $existingUser->setPassword('attacker-controlled-hash');
        $existingUser->setIsVerified(false);
        $existingUser->setHasPassword(true);

        $staleRefreshToken = new RefreshToken();
        $staleResetRequest = $this->createStub(ResetPasswordRequest::class);

        $refreshTokenRepo = $this->createMock(EntityRepository::class);
        $refreshTokenRepo->expects(self::once())
            ->method('findBy')
            ->with(['username' => 'alice@example.com'])
            ->willReturn([$staleRefreshToken]);

        $resetRequestRepo = $this->createMock(EntityRepository::class);
        $resetRequestRepo->expects(self::once())
            ->method('findBy')
            ->with(['user' => $existingUser])
            ->willReturn([$staleResetRequest]);

        $persisted = [];
        $removed = [];
        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnMap([
            [RefreshToken::class, $refreshTokenRepo],
            [ResetPasswordRequest::class, $resetRequestRepo],
        ]);
        $em->expects(self::exactly(2))
            ->method('remove')
            ->willReturnCallback(static function (object $entity) use (&$removed): void {
                $removed[] = $entity;
            });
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

        $hasher = $this->createMock(UserPasswordHasherInterface::class);
        $hasher->expects(self::once())
            ->method('hashPassword')
            ->with($existingUser, self::callback(static fn (string $plain): bool => strlen($plain) === 64))
            ->willReturn('rotated-random-hash');

        $resolver = new OAuthUserResolver($em, $userRepo, $oauthRepo, $hasher);
        $user = $resolver->resolveUser('google', $this->createIdentity(name: null));

        self::assertSame($existingUser, $user);
        self::assertTrue($user->isVerified());
        self::assertFalse($user->hasPassword());
        self::assertSame('rotated-random-hash', $user->getPassword());
        self::assertSame('alice', $user->getUsername());
        self::assertSame([$staleRefreshToken, $staleResetRequest], $removed);
        self::assertCount(1, $persisted);
        self::assertInstanceOf(UserOAuth::class, $persisted[0]);
        self::assertSame($existingUser, $persisted[0]->getUser());
    }

    public function testLinksExistingVerifiedLocalUserWithoutRotatingPassword(): void
    {
        $existingUser = new User();
        $existingUser->setEmail('alice@example.com');
        $existingUser->setPassword('existing-legit-hash');
        $existingUser->setIsVerified(true);
        $existingUser->setHasPassword(true);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::never())->method('remove');
        $em->expects(self::once())->method('persist');
        $em->expects(self::once())->method('flush');

        $userRepo = $this->createStub(UserRepository::class);
        $userRepo->method('findOneBy')->willReturn($existingUser);

        $oauthRepo = $this->createStub(UserOAuthRepository::class);
        $oauthRepo->method('findOneBy')->willReturn(null);

        $hasher = $this->createMock(UserPasswordHasherInterface::class);
        $hasher->expects(self::never())->method('hashPassword');

        $resolver = new OAuthUserResolver($em, $userRepo, $oauthRepo, $hasher);
        $user = $resolver->resolveUser('google', $this->createIdentity(name: 'Alice'));

        self::assertSame('existing-legit-hash', $user->getPassword());
        self::assertTrue($user->hasPassword());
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
