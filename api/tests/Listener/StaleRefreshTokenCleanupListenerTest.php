<?php

declare(strict_types=1);

namespace App\Tests\Listener;

use App\Entity\RefreshToken;
use App\Entity\User;
use App\EventListener\StaleRefreshTokenCleanupListener;
use Gesdinet\JWTRefreshTokenBundle\Model\RefreshTokenManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationSuccessEvent;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpFoundation\Response;

final class StaleRefreshTokenCleanupListenerTest extends TestCase
{
    public function testRevokesAndStripsStaleRefreshCookieOnPasswordLogin(): void
    {
        $request = Request::create('/core-api/auth/login', 'POST', [], ['refresh_token' => 'stale-token']);
        $requestStack = new RequestStack();
        $requestStack->push($request);

        $staleToken = new RefreshToken();
        $manager = $this->createMock(RefreshTokenManagerInterface::class);
        $manager->expects(self::once())
            ->method('get')
            ->with('stale-token')
            ->willReturn($staleToken);
        $manager->expects(self::once())
            ->method('delete')
            ->with($staleToken);

        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::never())->method('warning');

        $listener = new StaleRefreshTokenCleanupListener($requestStack, $manager, $logger);
        $listener->onAuthenticationSuccess(new AuthenticationSuccessEvent([], new User(), new Response()));

        self::assertFalse($request->cookies->has('refresh_token'));
    }

    public function testLeavesRefreshCookieUntouchedOnRefreshEndpoint(): void
    {
        $request = Request::create('/core-api/auth/refresh', 'POST', [], ['refresh_token' => 'active-token']);
        $requestStack = new RequestStack();
        $requestStack->push($request);

        $manager = $this->createMock(RefreshTokenManagerInterface::class);
        $manager->expects(self::never())->method('get');
        $manager->expects(self::never())->method('delete');

        $logger = $this->createMock(LoggerInterface::class);

        $listener = new StaleRefreshTokenCleanupListener($requestStack, $manager, $logger);
        $listener->onAuthenticationSuccess(new AuthenticationSuccessEvent([], new User(), new Response()));

        self::assertSame('active-token', $request->cookies->get('refresh_token'));
    }

    public function testLogsWarningAndStillStripsCookieWhenRevocationThrows(): void
    {
        $request = Request::create('/core-api/auth/login', 'POST', [], ['refresh_token' => 'broken-token']);
        $requestStack = new RequestStack();
        $requestStack->push($request);

        $manager = $this->createMock(RefreshTokenManagerInterface::class);
        $manager->expects(self::once())
            ->method('get')
            ->with('broken-token')
            ->willThrowException(new \RuntimeException('DB error'));

        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::once())
            ->method('warning')
            ->with(
                'Failed to revoke stale refresh token during password sign-in',
                ['error' => 'DB error'],
            );

        $listener = new StaleRefreshTokenCleanupListener($requestStack, $manager, $logger);
        $listener->onAuthenticationSuccess(new AuthenticationSuccessEvent([], new User(), new Response()));

        self::assertFalse($request->cookies->has('refresh_token'));
    }
}
