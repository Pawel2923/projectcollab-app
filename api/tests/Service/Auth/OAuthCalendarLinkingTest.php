<?php

namespace App\Tests\Service\Auth;

use App\DTO\Auth\OAuthUserdata;
use App\Entity\User;
use App\Entity\UserOAuth;
use App\Exception\OAuthException;
use App\Repository\UserOAuthRepository;
use App\Repository\UserRepository;
use App\Security\OAuth\OAuthExchangedIdentity;
use App\Security\OAuth\OAuthRedirectUrlResolver;
use App\Security\OAuth\OAuthStateManager;
use App\Security\OAuth\OAuthStatePayload;
use App\Security\OAuth\OAuthTokenEncryptor;
use App\Service\Auth\OAuthUserResolver;
use App\Util\UrlManagerInterface;
use Doctrine\ORM\EntityManagerInterface;
use League\OAuth2\Client\Provider\ResourceOwnerInterface;
use PHPUnit\Framework\TestCase;
use ReflectionProperty;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;

final class OAuthCalendarLinkingTest extends TestCase
{
    private function makeIdentity(string $providerId, string $email): OAuthExchangedIdentity
    {
        $owner = new class($providerId, $email) implements ResourceOwnerInterface {
            public function __construct(private string $id, private string $email)
            {
            }

            public function getId(): string
            {
                return $this->id;
            }

            public function toArray(): array
            {
                return ['sub' => $this->id, 'email' => $this->email, 'name' => 'Calendar User'];
            }
        };

        return new OAuthExchangedIdentity(
            userData: (new OAuthUserdata())->fromResourceOwner($owner),
            isEmailVerified: true,
            accessToken: 'plain-access-token',
            refreshToken: 'plain-refresh-token',
            expiresAt: time() + 3600,
        );
    }

    public function testLinkProviderToUserEncryptsTokensAndAllowsDifferentCalendarEmail(): void
    {
        $user = (new User())->setEmail('work@company.com');
        (new ReflectionProperty($user, 'id'))->setValue($user, 10);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('persist');
        $em->expects(self::once())->method('flush');

        $oauthRepo = $this->createStub(UserOAuthRepository::class);
        $oauthRepo->method('findOneBy')->willReturn(null);

        $encryptor = new OAuthTokenEncryptor('test-secret');

        $resolver = new OAuthUserResolver(
            $em,
            $this->createStub(UserRepository::class),
            $oauthRepo,
            $this->createStub(UserPasswordHasherInterface::class),
            $encryptor,
        );

        $linked = $resolver->linkProviderToUser($user, 'google', $this->makeIdentity('g-123', 'personal@gmail.com'));

        self::assertSame($user, $linked->getUser());
        self::assertSame('personal@gmail.com', $linked->getProviderEmail());
        self::assertSame('work@company.com', $user->getEmail());
        self::assertTrue($encryptor->isEncrypted($linked->getAccessToken()));
        self::assertTrue($encryptor->isEncrypted($linked->getRefreshToken()));
        self::assertSame('plain-access-token', $encryptor->decrypt($linked->getAccessToken()));
        self::assertSame('plain-refresh-token', $encryptor->decrypt($linked->getRefreshToken()));
        self::assertFalse($linked->needsReauth());
    }

    public function testLinkProviderToUserRejectsAccountAlreadyLinkedToDifferentUser(): void
    {
        $currentUser = (new User())->setEmail('alice@company.com');
        (new ReflectionProperty($currentUser, 'id'))->setValue($currentUser, 10);

        $otherUser = (new User())->setEmail('bob@company.com');
        (new ReflectionProperty($otherUser, 'id'))->setValue($otherUser, 20);

        $existingOAuth = (new UserOAuth())
            ->setUser($otherUser)
            ->setProvider('google')
            ->setProviderId('g-shared');

        $oauthRepo = $this->createStub(UserOAuthRepository::class);
        $oauthRepo->method('findOneBy')->willReturn($existingOAuth);

        $resolver = new OAuthUserResolver(
            $this->createStub(EntityManagerInterface::class),
            $this->createStub(UserRepository::class),
            $oauthRepo,
            $this->createStub(UserPasswordHasherInterface::class),
            new OAuthTokenEncryptor('test-secret'),
        );

        try {
            $resolver->linkProviderToUser($currentUser, 'google', $this->makeIdentity('g-shared', 'shared@gmail.com'));
            self::fail('Expected OAuthException to be thrown');
        } catch (OAuthException $exception) {
            self::assertSame(OAuthException::ERROR_ALREADY_LINKED, $exception->getErrorCode());
        }
    }

    public function testStateManagerEncodesAndValidatesLinkModeWithUserId(): void
    {
        $urlManager = $this->createStub(UrlManagerInterface::class);
        $urlManager->method('getFrontendUrl')->willReturn('https://localhost/spa');
        $urlManager->method('getBackendUrl')->willReturn('https://localhost/core-api');

        $redirectResolver = new OAuthRedirectUrlResolver(
            $urlManager,
            $this->createStub(UrlGeneratorInterface::class),
        );
        $stateManager = new OAuthStateManager('secret-key', $redirectResolver, 'localhost');

        $initRequest = Request::create('/core-api/calendar/oauth/google/connect', 'GET');
        $issued = $stateManager->issueState(
            request: $initRequest,
            provider: 'google',
            redirectUrl: '/organizations/1/projects/2/summary/gantt',
            mode: OAuthStatePayload::MODE_LINK,
            linkUserId: 42,
        );

        $callbackRequest = Request::create(
            '/core-api/auth/oauth/google/callback?state=' . urlencode($issued['state']),
            'GET',
            [],
            [OAuthStateManager::COOKIE_NAME => $issued['cookie']->getValue()],
        );

        $payload = $stateManager->validateRequestState($callbackRequest, 'google');

        self::assertTrue($payload->isLinkMode());
        self::assertSame(42, $payload->linkUserId);
        self::assertSame('/organizations/1/projects/2/summary/gantt', $payload->redirectUrl);
    }
}
