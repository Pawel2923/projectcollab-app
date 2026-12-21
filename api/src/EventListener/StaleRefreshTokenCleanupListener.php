<?php

namespace App\EventListener;

use Gesdinet\JWTRefreshTokenBundle\Model\RefreshTokenManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationSuccessEvent;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpFoundation\RequestStack;
use Throwable;

/**
 * Strips and revokes any pre-existing refresh_token cookie on password login
 * before Gesdinet's AttachRefreshTokenOnSuccessListener runs, ensuring a fresh
 * refresh token is always minted for the newly authenticated user.
 */
final readonly class StaleRefreshTokenCleanupListener
{
    public function __construct(
        private RequestStack $requestStack,
        private RefreshTokenManagerInterface $refreshTokenManager,
        private LoggerInterface $logger,
    ) {
    }

    public function onAuthenticationSuccess(AuthenticationSuccessEvent $event): void
    {
        $request = $this->requestStack->getCurrentRequest();
        if ($request === null || $request->getPathInfo() !== '/core-api/auth/login') {
            return;
        }

        $existingRefreshToken = $request->cookies->get('refresh_token');
        if (!is_string($existingRefreshToken) || $existingRefreshToken === '') {
            return;
        }

        try {
            $staleToken = $this->refreshTokenManager->get($existingRefreshToken);
            if ($staleToken !== null) {
                $this->refreshTokenManager->delete($staleToken);
            }
        } catch (Throwable $exception) {
            $this->logger->warning('Failed to revoke stale refresh token during password sign-in', [
                'error' => $exception->getMessage(),
            ]);
        }

        $request->cookies->remove('refresh_token');
    }
}
