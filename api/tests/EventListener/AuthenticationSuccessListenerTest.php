<?php

declare(strict_types=1);

namespace App\Tests\EventListener;

use App\Entity\User;
use App\EventListener\AuthenticationSuccessListener;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationSuccessEvent;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Jwt\Grant;
use Symfony\Component\Mercure\Jwt\TokenFactoryInterface;

final class AuthenticationSuccessListenerTest extends TestCase
{
    public function testIssuesPerUserUrlPatternMercureGrantInsteadOfWildcard(): void
    {
        $user = new User()->setEmail('alice@example.com')->setIsVerified(true);
        new \ReflectionProperty($user, 'id')->setValue($user, 42);

        $capturedSubscribe = null;
        $capturedClaims = null;

        $tokenFactory = $this->createMock(TokenFactoryInterface::class);
        $tokenFactory->expects(self::once())
            ->method('create')
            ->with(
                self::callback(static function (?array $subscribe) use (&$capturedSubscribe): bool {
                    $capturedSubscribe = $subscribe;

                    return true;
                }),
                self::callback(static function (array $claims) use (&$capturedClaims): bool {
                    $capturedClaims = $claims;

                    return true;
                }),
            )
            ->willReturn('signed-mercure-jwt');

        $hub = $this->createStub(HubInterface::class);
        $hub->method('getFactory')->willReturn($tokenFactory);
        $hub->method('getCookieName')->willReturn('__Secure-mercure_access_token');

        $requestStack = new RequestStack();
        $requestStack->push(Request::create('/core-api/auth/login', 'POST', [], [], [], ['HTTPS' => 'on']));

        $response = new Response();
        $event = new AuthenticationSuccessEvent([], $user, $response);

        $listener = new AuthenticationSuccessListener($hub, $requestStack, '');
        $listener->onAuthenticationSuccess($event);

        self::assertIsArray($capturedSubscribe);
        self::assertCount(1, $capturedSubscribe);
        self::assertInstanceOf(Grant::class, $capturedSubscribe[0]);
        self::assertSame([Grant::ACTION_SUBSCRIBE], $capturedSubscribe[0]->actions);
        self::assertSame(['urlpattern' => ['/users/42/*']], $capturedSubscribe[0]->topics);
        self::assertSame('user:42', $capturedClaims['sub'] ?? null);

        $cookies = $response->headers->getCookies();
        self::assertCount(1, $cookies);
        self::assertSame('__Secure-mercure_access_token', $cookies[0]->getName());
        self::assertTrue($cookies[0]->isSecure());
        self::assertTrue($cookies[0]->isHttpOnly());
    }

    public function testDoesNotMintMercureCookieAndClearsExistingCookiesForUnverifiedUser(): void
    {
        $user = new User()->setEmail('pending@example.com')->setIsVerified(false);
        new \ReflectionProperty($user, 'id')->setValue($user, 42);

        $tokenFactory = $this->createMock(TokenFactoryInterface::class);
        $tokenFactory->expects(self::never())->method('create');

        $hub = $this->createStub(HubInterface::class);
        $hub->method('getFactory')->willReturn($tokenFactory);
        $hub->method('getCookieName')->willReturn('__Secure-mercure_access_token');

        $requestStack = new RequestStack();
        $requestStack->push(Request::create('/core-api/auth/login', 'POST', [], [], [], ['HTTPS' => 'on']));

        $response = new Response();
        $event = new AuthenticationSuccessEvent([], $user, $response);

        $listener = new AuthenticationSuccessListener($hub, $requestStack, '');
        $listener->onAuthenticationSuccess($event);

        $cookies = $response->headers->getCookies();
        self::assertNotEmpty($cookies);
        foreach ($cookies as $cookie) {
            self::assertSame('', (string) $cookie->getValue());
            self::assertSame(1, $cookie->getExpiresTime());
        }
    }

    public function testSkipsMercureCookieWhenUserHasNoId(): void
    {
        $user = new User()->setEmail('new@example.com');

        $tokenFactory = $this->createMock(TokenFactoryInterface::class);
        $tokenFactory->expects(self::never())->method('create');

        $hub = $this->createStub(HubInterface::class);
        $hub->method('getFactory')->willReturn($tokenFactory);

        $response = new Response();
        $event = new AuthenticationSuccessEvent([], $user, $response);

        $listener = new AuthenticationSuccessListener($hub, new RequestStack(), '');
        $listener->onAuthenticationSuccess($event);

        self::assertCount(0, $response->headers->getCookies());
    }
}
