<?php

declare(strict_types=1);

namespace App\EventListener;

use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\HttpKernel\KernelEvents;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

#[AsEventListener(event: KernelEvents::REQUEST, priority: 20)]
final readonly class AuthRefreshRateLimitListener
{
    public function __construct(
        #[Autowire(service: 'limiter.auth_refresh_ip')]
        private RateLimiterFactoryInterface $authRefreshIpLimiter,
    ) {
    }

    public function __invoke(RequestEvent $event): void
    {
        if (!$event->isMainRequest()) {
            return;
        }

        $request = $event->getRequest();
        if ($request->getPathInfo() !== '/core-api/auth/refresh') {
            return;
        }

        $clientIp = $request->getClientIp() ?? 'unknown';
        $limit = $this->authRefreshIpLimiter->create('auth_refresh_ip:' . $clientIp)->consume(1);
        if (!$limit->isAccepted()) {
            $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
            throw new TooManyRequestsHttpException($retryAfter, 'Too many token refresh attempts. Please try again later.');
        }
    }
}
