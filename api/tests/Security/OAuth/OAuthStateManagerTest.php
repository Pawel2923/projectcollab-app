<?php

namespace App\Tests\Security\OAuth;

use App\Exception\OAuthException;
use App\Security\OAuth\OAuthRedirectUrlResolver;
use App\Security\OAuth\OAuthStateManager;
use App\Util\UrlManagerInterface;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;

final class OAuthStateManagerTest extends TestCase
{
    private function createManager(): OAuthStateManager
    {
        $urlManager = $this->createStub(UrlManagerInterface::class);
        $urlManager->method('getBackendUrl')->willReturn('https://localhost/core-api');
        $urlManager->method('getFrontendUrl')->willReturn('https://localhost/spa');

        $urlGenerator = $this->createStub(UrlGeneratorInterface::class);
        $urlGenerator->method('generate')->willReturn('/core-api/auth/oauth/google/callback');

        return new OAuthStateManager(
            secret: 'test-app-secret-key',
            redirectUrlResolver: new OAuthRedirectUrlResolver($urlManager, $urlGenerator),
            cookieDomain: 'localhost',
        );
    }

    public function testIssuesAndValidatesStatelessStateAndCookie(): void
    {
        $manager = $this->createManager();
        $connectRequest = Request::create('/core-api/auth/oauth/google', 'GET', [], [], [], ['HTTPS' => 'on']);

        $issued = $manager->issueState($connectRequest, 'google', '/organizations/12', 'signup', 1_700_000_000);

        $cookie = $issued['cookie'];
        self::assertSame(OAuthStateManager::COOKIE_NAME, $cookie->getName());
        self::assertSame(OAuthStateManager::COOKIE_PATH, $cookie->getPath());
        self::assertSame('localhost', $cookie->getDomain());
        self::assertTrue($cookie->isHttpOnly());
        self::assertTrue($cookie->isSecure());
        self::assertSame(Cookie::SAMESITE_LAX, $cookie->getSameSite());

        $callbackRequest = Request::create(
            '/core-api/auth/oauth/google/callback',
            'GET',
            ['state' => $issued['state']],
            [OAuthStateManager::COOKIE_NAME => $cookie->getValue()],
            [],
            ['HTTPS' => 'on'],
        );

        $payload = $manager->validateRequestState($callbackRequest, 'google', 1_700_000_100);

        self::assertSame('google', $payload->provider);
        self::assertSame('/organizations/12', $payload->redirectUrl);
        self::assertSame('signup', $payload->origin);
    }

    public function testRejectsTamperedStateSignature(): void
    {
        $manager = $this->createManager();
        $connectRequest = Request::create('/core-api/auth/oauth/google', 'GET');
        $issued = $manager->issueState($connectRequest, 'google', null, 'signin', 1_700_000_000);

        $callbackRequest = Request::create(
            '/core-api/auth/oauth/google/callback',
            'GET',
            ['state' => $issued['state'] . 'tampered'],
            [OAuthStateManager::COOKIE_NAME => $issued['cookie']->getValue()],
        );

        $this->expectException(OAuthException::class);
        $manager->validateRequestState($callbackRequest, 'google', 1_700_000_010);
    }

    public function testRejectsMismatchedStateCookieNonce(): void
    {
        $manager = $this->createManager();
        $connectRequest = Request::create('/core-api/auth/oauth/google', 'GET');
        $issued = $manager->issueState($connectRequest, 'google', null, 'signin', 1_700_000_000);

        $callbackRequest = Request::create(
            '/core-api/auth/oauth/google/callback',
            'GET',
            ['state' => $issued['state']],
            [OAuthStateManager::COOKIE_NAME => 'different-nonce'],
        );

        $this->expectException(OAuthException::class);
        $manager->validateRequestState($callbackRequest, 'google', 1_700_000_010);
    }

    public function testRejectsExpiredStateAndAllowsPeekRecovery(): void
    {
        $manager = $this->createManager();
        $connectRequest = Request::create('/core-api/auth/oauth/google', 'GET');
        $issued = $manager->issueState($connectRequest, 'google', '/organizations/5', 'signup', 1_700_000_000);

        $peeked = $manager->peekPayload($issued['state']);
        self::assertNotNull($peeked);
        self::assertSame('signup', $peeked->origin);
        self::assertSame('/organizations/5', $peeked->redirectUrl);

        $callbackRequest = Request::create(
            '/core-api/auth/oauth/google/callback',
            'GET',
            ['state' => $issued['state']],
            [OAuthStateManager::COOKIE_NAME => $issued['cookie']->getValue()],
        );

        $this->expectException(OAuthException::class);
        $manager->validateRequestState($callbackRequest, 'google', 1_700_000_601);
    }

    public function testRejectsProviderMismatch(): void
    {
        $manager = $this->createManager();
        $connectRequest = Request::create('/core-api/auth/oauth/google', 'GET');
        $issued = $manager->issueState($connectRequest, 'google', null, 'signin', 1_700_000_000);

        $callbackRequest = Request::create(
            '/core-api/auth/oauth/microsoft-entra-id/callback',
            'GET',
            ['state' => $issued['state']],
            [OAuthStateManager::COOKIE_NAME => $issued['cookie']->getValue()],
        );

        $this->expectException(OAuthException::class);
        $manager->validateRequestState($callbackRequest, 'microsoft-entra-id', 1_700_000_010);
    }
}
