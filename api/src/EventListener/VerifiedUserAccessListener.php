<?php

declare(strict_types=1);

namespace App\EventListener;

use App\Entity\User;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\Security\Core\Authentication\Token\Storage\TokenStorageInterface;

/**
 * Blocks authenticated users whose email address has not been verified from
 * accessing protected application API resources.
 *
 * Runs at priority 7: immediately after Symfony's Firewall (priority 8) populates
 * the security token, and before API Platform's ReadListener (priority 4) or
 * custom controllers execute.
 */
#[AsEventListener(event: KernelEvents::REQUEST, priority: 7)]
final readonly class VerifiedUserAccessListener
{
    public function __construct(
        private TokenStorageInterface $tokenStorage,
    ) {
    }

    public function __invoke(RequestEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }

        $request = $event->getRequest();
        if ($request->isMethod('OPTIONS')) {
            return;
        }

        $path = $request->getPathInfo();
        if ($path !== '/core-api' && !str_starts_with($path, '/core-api/')) {
            return;
        }

        $user = $this->tokenStorage->getToken()?->getUser();
        if (!$user instanceof User || $user->isVerified() === true) {
            return;
        }

        if ($this->isAllowedForUnverifiedUser($path, $request->getMethod())) {
            return;
        }

        $event->setResponse(new JsonResponse([
            'code' => 'EMAIL_NOT_VERIFIED',
            'title' => 'Email verification required',
            'detail' => 'Please verify your email address before accessing this resource.',
        ], Response::HTTP_FORBIDDEN));
    }

    private function isAllowedForUnverifiedUser(string $path, string $method): bool
    {
        $normalizedMethod = strtoupper($method);

        if ($normalizedMethod === 'GET') {
            if ($path === '/core-api/health') {
                return true;
            }

            if (preg_match('#^/core-api/users/me(\.[a-z0-9]+)?$#i', $path) === 1) {
                return true;
            }

            if (preg_match('#^/core-api/auth/oauth/[^/]+(/callback)?$#', $path) === 1) {
                return true;
            }

            if (preg_match('#^/core-api/reset-password/validate(\.[a-z0-9]+)?$#i', $path) === 1) {
                return true;
            }

            return false;
        }

        if ($normalizedMethod === 'POST') {
            if (preg_match('#^/core-api/auth/(login|refresh|logout)$#', $path) === 1) {
                return true;
            }

            if (preg_match('#^/core-api/verify-email(/send)?(\.[a-z0-9]+)?$#i', $path) === 1) {
                return true;
            }

            if (preg_match('#^/core-api/reset-password/(send|reset)(\.[a-z0-9]+)?$#i', $path) === 1) {
                return true;
            }
        }

        return false;
    }
}
