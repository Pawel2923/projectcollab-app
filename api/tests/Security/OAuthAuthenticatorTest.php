<?php

namespace App\Tests\Security;

use App\DTO\Auth\OAuthUserdata;
use App\Entity\RefreshToken;
use App\Entity\User;
use App\Exception\OAuthException;
use App\Repository\UserOAuthRepository;
use App\Repository\UserRepository;
use App\Security\OAuth\OAuthExchangedIdentity;
use App\Security\OAuth\OAuthProviderHandlerInterface;
use App\Security\OAuth\OAuthProviderRegistry;
use App\Security\OAuth\OAuthRedirectUrlResolver;
use App\Security\OAuth\OAuthStateManager;
use App\Security\OAuthAuthenticator;
use App\Service\Auth\OAuthUserResolver;
use App\Util\UrlManagerInterface;
use Doctrine\ORM\EntityManagerInterface;
use Gesdinet\JWTRefreshTokenBundle\Model\RefreshTokenManagerInterface;
use League\OAuth2\Client\Provider\ResourceOwnerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Security\Http\Authentication\AuthenticationSuccessHandler;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;

final class OAuthAuthenticatorTest extends TestCase
{
    private function createRedirectResolver(): OAuthRedirectUrlResolver
    {
        $urlManager = $this->createStub(UrlManagerInterface::class);
        $urlManager->method('getBackendUrl')->willReturn('https://localhost/core-api');
        $urlManager->method('getFrontendUrl')->willReturn('https://localhost/spa');

        $urlGenerator = $this->createStub(UrlGeneratorInterface::class);
        $urlGenerator->method('generate')->willReturn('/core-api/auth/oauth/google/callback');

        return new OAuthRedirectUrlResolver($urlManager, $urlGenerator);
    }

    public function testSupportsOnlyGetCallbackRoute(): void
    {
        $redirectResolver = $this->createRedirectResolver();
        $stateManager = new OAuthStateManager('secret', $redirectResolver, 'localhost');

        $authenticator = new OAuthAuthenticator(
            new OAuthProviderRegistry([]),
            $stateManager,
            $redirectResolver,
            new OAuthUserResolver(
                $this->createStub(EntityManagerInterface::class),
                $this->createStub(UserRepository::class),
                $this->createStub(UserOAuthRepository::class),
                $this->createStub(UserPasswordHasherInterface::class),
            ),
            $this->createStub(AuthenticationSuccessHandler::class),
            $this->createStub(RefreshTokenManagerInterface::class),
            $this->createStub(LoggerInterface::class),
        );

        $validRequest = Request::create('/core-api/auth/oauth/google/callback', 'GET');
        $validRequest->attributes->set('_route', 'auth_oauth_callback');
        self::assertTrue($authenticator->supports($validRequest));

        $postRequest = Request::create('/core-api/auth/oauth/google/callback', 'POST');
        $postRequest->attributes->set('_route', 'auth_oauth_callback');
        self::assertFalse($authenticator->supports($postRequest));
    }

    public function testAuthenticateExchangesCodeAndOnSuccessSetsAuthCookiesAndClearsStaleRefreshToken(): void
    {
        $redirectResolver = $this->createRedirectResolver();
        $stateManager = new OAuthStateManager('secret', $redirectResolver, 'localhost');

        $connectRequest = Request::create('/core-api/auth/oauth/google', 'GET', [], [], [], ['HTTPS' => 'on']);
        $issued = $stateManager->issueState($connectRequest, 'google', '/organizations/7', 'signin');

        $owner = new class() implements ResourceOwnerInterface {
            public function getId(): string
            {
                return 'google-999';
            }

            public function toArray(): array
            {
                return [
                    'sub' => 'google-999',
                    'email' => 'bob@example.com',
                    'name' => 'Bob',
                    'email_verified' => true,
                ];
            }
        };

        $identity = new OAuthExchangedIdentity(
            userData: new OAuthUserdata()->fromResourceOwner($owner),
            isEmailVerified: true,
            accessToken: 'google-access',
            refreshToken: 'google-refresh',
            expiresAt: time() + 3600,
        );

        $handler = $this->createMock(OAuthProviderHandlerInterface::class);
        $handler->method('getProviderKey')->willReturn('google');
        $handler->expects(self::once())
            ->method('exchangeAuthorizationCode')
            ->with('auth-code-123', 'https://localhost/core-api/auth/oauth/google/callback')
            ->willReturn($identity);

        $user = new User();
        $user->setEmail('bob@example.com');
        $user->setIsVerified(true);

        $userRepo = $this->createStub(UserRepository::class);
        $userRepo->method('findOneBy')->willReturn($user);

        $oauthRepo = $this->createStub(UserOAuthRepository::class);
        $oauthRepo->method('findOneBy')->willReturn(null);

        $jwtResponse = new Response();
        $jwtResponse->headers->setCookie(Cookie::create('token', 'jwt-value', time() + 3600, '/', 'localhost', true, true, false, Cookie::SAMESITE_LAX));
        $jwtResponse->headers->setCookie(Cookie::create('refresh_token', 'fresh-refresh', time() + 86400, '/core-api/auth', 'localhost', true, true, false, Cookie::SAMESITE_LAX));
        $jwtResponse->headers->setCookie(Cookie::create('mercureAuthorization', 'mercure-jwt', time() + 3600, '/', 'localhost', true, true, false, Cookie::SAMESITE_LAX));

        $successHandler = $this->createMock(AuthenticationSuccessHandler::class);
        $successHandler->expects(self::once())
            ->method('handleAuthenticationSuccess')
            ->with($user)
            ->willReturn($jwtResponse);

        $staleRefreshEntity = new RefreshToken();
        $refreshTokenManager = $this->createMock(RefreshTokenManagerInterface::class);
        $refreshTokenManager->expects(self::once())
            ->method('get')
            ->with('stale-refresh-cookie')
            ->willReturn($staleRefreshEntity);
        $refreshTokenManager->expects(self::once())
            ->method('delete')
            ->with($staleRefreshEntity);

        $authenticator = new OAuthAuthenticator(
            new OAuthProviderRegistry([$handler]),
            $stateManager,
            $redirectResolver,
            new OAuthUserResolver(
                $this->createStub(EntityManagerInterface::class),
                $userRepo,
                $oauthRepo,
                $this->createStub(UserPasswordHasherInterface::class),
            ),
            $successHandler,
            $refreshTokenManager,
            $this->createStub(LoggerInterface::class),
        );

        $callbackRequest = Request::create(
            '/core-api/auth/oauth/google/callback',
            'GET',
            ['code' => 'auth-code-123', 'state' => $issued['state']],
            [
                OAuthStateManager::COOKIE_NAME => $issued['cookie']->getValue(),
                'refresh_token' => 'stale-refresh-cookie',
            ],
            [],
            ['HTTPS' => 'on'],
        );
        $callbackRequest->attributes->set('_route', 'auth_oauth_callback');
        $callbackRequest->attributes->set('provider', 'google');

        $passport = $authenticator->authenticate($callbackRequest);
        self::assertSame($user, $passport->getUser());

        $token = $this->createStub(TokenInterface::class);
        $token->method('getUser')->willReturn($user);

        $response = $authenticator->onAuthenticationSuccess($callbackRequest, $token, 'main');

        self::assertInstanceOf(RedirectResponse::class, $response);
        self::assertSame('https://localhost/spa/organizations/7', $response->getTargetUrl());
        self::assertFalse($callbackRequest->cookies->has('refresh_token'));

        $cookiesByName = [];
        foreach ($response->headers->getCookies() as $cookie) {
            $cookiesByName[$cookie->getName()] = $cookie;
        }

        self::assertArrayHasKey('token', $cookiesByName);
        self::assertSame('jwt-value', $cookiesByName['token']->getValue());
        self::assertArrayHasKey('refresh_token', $cookiesByName);
        self::assertSame('fresh-refresh', $cookiesByName['refresh_token']->getValue());
        self::assertArrayHasKey('mercureAuthorization', $cookiesByName);
        self::assertArrayHasKey(OAuthStateManager::COOKIE_NAME, $cookiesByName);
        self::assertSame(1, $cookiesByName[OAuthStateManager::COOKIE_NAME]->getExpiresTime());
    }

    public function testAccessDeniedRedirectsToOriginWithAccessDeniedErrorAndClearsStateCookie(): void
    {
        $redirectResolver = $this->createRedirectResolver();
        $stateManager = new OAuthStateManager('secret', $redirectResolver, 'localhost');

        $connectRequest = Request::create('/core-api/auth/oauth/google', 'GET', [], [], [], ['HTTPS' => 'on']);
        $issued = $stateManager->issueState($connectRequest, 'google', '/organizations/join/abc', 'signup');

        $authenticator = new OAuthAuthenticator(
            new OAuthProviderRegistry([]),
            $stateManager,
            $redirectResolver,
            new OAuthUserResolver(
                $this->createStub(EntityManagerInterface::class),
                $this->createStub(UserRepository::class),
                $this->createStub(UserOAuthRepository::class),
                $this->createStub(UserPasswordHasherInterface::class),
            ),
            $this->createStub(AuthenticationSuccessHandler::class),
            $this->createStub(RefreshTokenManagerInterface::class),
            $this->createStub(LoggerInterface::class),
        );

        $callbackRequest = Request::create(
            '/core-api/auth/oauth/google/callback',
            'GET',
            ['error' => 'access_denied', 'state' => $issued['state']],
            [],
            [],
            ['HTTPS' => 'on'],
        );
        $callbackRequest->attributes->set('_route', 'auth_oauth_callback');
        $callbackRequest->attributes->set('provider', 'google');

        try {
            $authenticator->authenticate($callbackRequest);
            self::fail('Expected OAuthException');
        } catch (OAuthException $exception) {
            $response = $authenticator->onAuthenticationFailure($callbackRequest, $exception);
            self::assertInstanceOf(RedirectResponse::class, $response);
            self::assertSame(
                'https://localhost/spa/signup?error=AccessDenied&redirectUrl=%2Forganizations%2Fjoin%2Fabc',
                $response->getTargetUrl(),
            );
            $cookies = $response->headers->getCookies();
            self::assertCount(1, $cookies);
            self::assertSame(OAuthStateManager::COOKIE_NAME, $cookies[0]->getName());
            self::assertSame(1, $cookies[0]->getExpiresTime());
        }
    }
}
