<?php

declare(strict_types=1);

namespace App\Tests\EventListener;

use App\Entity\User;
use App\EventListener\VerifiedUserAccessListener;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\HttpKernelInterface;
use Symfony\Component\Security\Core\Authentication\Token\Storage\TokenStorageInterface;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;

final class VerifiedUserAccessListenerTest extends TestCase
{
    private function createRequestEvent(Request $request, int $requestType = HttpKernelInterface::MAIN_REQUEST): RequestEvent
    {
        return new RequestEvent(
            $this->createStub(HttpKernelInterface::class),
            $request,
            $requestType,
        );
    }

    private function createTokenStorage(?User $user): TokenStorageInterface
    {
        $tokenStorage = $this->createStub(TokenStorageInterface::class);
        if ($user === null) {
            $tokenStorage->method('getToken')->willReturn(null);

            return $tokenStorage;
        }

        $token = $this->createStub(TokenInterface::class);
        $token->method('getUser')->willReturn($user);
        $tokenStorage->method('getToken')->willReturn($token);

        return $tokenStorage;
    }

    public function testAllowsUnauthenticatedRequestsToPassThrough(): void
    {
        $listener = new VerifiedUserAccessListener($this->createTokenStorage(null));
        $event = $this->createRequestEvent(Request::create('/core-api/organizations', 'GET'));

        $listener($event);

        self::assertNull($event->getResponse());
    }

    public function testAllowsVerifiedUsersOnProtectedEndpoints(): void
    {
        $user = new User()->setEmail('verified@example.com')->setIsVerified(true);
        $listener = new VerifiedUserAccessListener($this->createTokenStorage($user));
        $event = $this->createRequestEvent(Request::create('/core-api/organizations', 'GET'));

        $listener($event);

        self::assertNull($event->getResponse());
    }

    public function testIgnoresSubRequests(): void
    {
        $user = new User()->setEmail('unverified@example.com')->setIsVerified(false);
        $listener = new VerifiedUserAccessListener($this->createTokenStorage($user));
        $event = $this->createRequestEvent(
            Request::create('/core-api/organizations', 'GET'),
            HttpKernelInterface::SUB_REQUEST,
        );

        $listener($event);

        self::assertNull($event->getResponse());
    }

    #[DataProvider('provideAllowedUnverifiedRequests')]
    public function testAllowsExplicitlyAllowlistedEndpointsForUnverifiedUsers(string $method, string $path): void
    {
        $user = new User()->setEmail('unverified@example.com')->setIsVerified(false);
        $listener = new VerifiedUserAccessListener($this->createTokenStorage($user));
        $event = $this->createRequestEvent(Request::create($path, $method));

        $listener($event);

        self::assertNull($event->getResponse());
    }

    /**
     * @return iterable<string, array{0: string, 1: string}>
     */
    public static function provideAllowedUnverifiedRequests(): iterable
    {
        yield 'current user me' => ['GET', '/core-api/users/me'];
        yield 'current user me jsonld' => ['GET', '/core-api/users/me.jsonld'];
        yield 'health check' => ['GET', '/core-api/health'];
        yield 'login' => ['POST', '/core-api/auth/login'];
        yield 'refresh' => ['POST', '/core-api/auth/refresh'];
        yield 'logout' => ['POST', '/core-api/auth/logout'];
        yield 'oauth connect' => ['GET', '/core-api/auth/oauth/google'];
        yield 'oauth callback' => ['GET', '/core-api/auth/oauth/google/callback'];
        yield 'verify email' => ['POST', '/core-api/verify-email'];
        yield 'resend verify email' => ['POST', '/core-api/verify-email/send'];
        yield 'reset password send' => ['POST', '/core-api/reset-password/send'];
        yield 'reset password reset' => ['POST', '/core-api/reset-password/reset'];
        yield 'reset password validate' => ['GET', '/core-api/reset-password/validate'];
        yield 'cors preflight' => ['OPTIONS', '/core-api/organizations'];
    }

    #[DataProvider('provideBlockedUnverifiedRequests')]
    public function testBlocksProtectedAppResourcesWithForbiddenForUnverifiedUsers(string $method, string $path): void
    {
        $user = new User()->setEmail('unverified@example.com')->setIsVerified(false);
        $listener = new VerifiedUserAccessListener($this->createTokenStorage($user));
        $event = $this->createRequestEvent(Request::create($path, $method));

        $listener($event);

        $response = $event->getResponse();
        self::assertNotNull($response);
        self::assertSame(Response::HTTP_FORBIDDEN, $response->getStatusCode());

        $payload = json_decode((string) $response->getContent(), true, 512, \JSON_THROW_ON_ERROR);
        self::assertSame('EMAIL_NOT_VERIFIED', $payload['code'] ?? null);
    }

    /**
     * @return iterable<string, array{0: string, 1: string}>
     */
    public static function provideBlockedUnverifiedRequests(): iterable
    {
        yield 'organizations collection' => ['GET', '/core-api/organizations'];
        yield 'create organization' => ['POST', '/core-api/organizations'];
        yield 'projects collection' => ['GET', '/core-api/projects'];
        yield 'issues collection' => ['GET', '/core-api/issues'];
        yield 'chats collection' => ['GET', '/core-api/chats'];
        yield 'search' => ['GET', '/core-api/search'];
        yield 'account update' => ['PATCH', '/core-api/users/me'];
        yield 'account delete' => ['DELETE', '/core-api/users/me'];
        yield 'account export' => ['GET', '/core-api/users/me/export'];
        yield 'account oauth connections' => ['GET', '/core-api/users/me/oauth-connections'];
        yield 'user by id' => ['GET', '/core-api/users/42'];
        yield 'calendar oauth connect' => ['GET', '/core-api/calendar/oauth/google/connect'];
    }
}
