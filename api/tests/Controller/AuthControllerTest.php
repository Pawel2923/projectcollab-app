<?php

namespace App\Tests\Controller;

use App\Controller\AuthController;
use App\Exception\OAuthException;
use App\Security\OAuth\OAuthProviderHandlerInterface;
use App\Security\OAuth\OAuthProviderRegistry;
use App\Security\OAuth\OAuthRedirectUrlResolver;
use App\Security\OAuth\OAuthStateManager;
use App\Util\UrlManagerInterface;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;

final class AuthControllerTest extends TestCase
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

    public function testConnectRedirectsToProviderAndSetsStateCookie(): void
    {
        $redirectResolver = $this->createRedirectResolver();
        $stateManager = new OAuthStateManager('secret', $redirectResolver, 'localhost');

        $handler = $this->createMock(OAuthProviderHandlerInterface::class);
        $handler->method('getProviderKey')->willReturn('google');
        $handler->expects(self::once())
            ->method('createAuthorizationRedirect')
            ->with(
                self::isType('string'),
                'https://localhost/core-api/auth/oauth/google/callback',
            )
            ->willReturn(new RedirectResponse('https://accounts.google.com/o/oauth2/v2/auth?access_type=offline'));

        $controller = new AuthController(
            new OAuthProviderRegistry([$handler]),
            $stateManager,
            $redirectResolver,
            $this->createStub(LoggerInterface::class),
        );

        $request = Request::create(
            '/core-api/auth/oauth/google',
            'GET',
            ['redirectUrl' => '/organizations/3', 'origin' => 'signin'],
            [],
            [],
            ['HTTPS' => 'on'],
        );

        $response = $controller->connect('google', $request);

        self::assertInstanceOf(RedirectResponse::class, $response);
        self::assertSame('https://accounts.google.com/o/oauth2/v2/auth?access_type=offline', $response->getTargetUrl());

        $cookies = $response->headers->getCookies();
        self::assertCount(1, $cookies);
        self::assertSame(OAuthStateManager::COOKIE_NAME, $cookies[0]->getName());
        self::assertSame(OAuthStateManager::COOKIE_PATH, $cookies[0]->getPath());
    }

    public function testConnectRedirectsToSpaConfigurationErrorWhenProviderUnconfigured(): void
    {
        $redirectResolver = $this->createRedirectResolver();
        $stateManager = new OAuthStateManager('secret', $redirectResolver, 'localhost');

        $handler = $this->createMock(OAuthProviderHandlerInterface::class);
        $handler->method('getProviderKey')->willReturn('google');
        $handler->method('createAuthorizationRedirect')
            ->willThrowException(OAuthException::configuration('Missing GOOGLE_CLIENT_ID'));

        $controller = new AuthController(
            new OAuthProviderRegistry([$handler]),
            $stateManager,
            $redirectResolver,
            $this->createStub(LoggerInterface::class),
        );

        $request = Request::create(
            '/core-api/auth/oauth/google',
            'GET',
            ['origin' => 'signup'],
        );

        $response = $controller->connect('google', $request);

        self::assertInstanceOf(RedirectResponse::class, $response);
        self::assertSame('https://localhost/spa/signup?error=Configuration', $response->getTargetUrl());
    }

    public function testConnectRedirectsToSpaConfigurationErrorForUnsupportedProvider(): void
    {
        $redirectResolver = $this->createRedirectResolver();
        $stateManager = new OAuthStateManager('secret', $redirectResolver, 'localhost');

        $controller = new AuthController(
            new OAuthProviderRegistry([]),
            $stateManager,
            $redirectResolver,
            $this->createStub(LoggerInterface::class),
        );

        $request = Request::create('/core-api/auth/oauth/github', 'GET');
        $response = $controller->connect('github', $request);

        self::assertInstanceOf(RedirectResponse::class, $response);
        self::assertSame('https://localhost/spa/signin?error=Configuration', $response->getTargetUrl());
    }
}
