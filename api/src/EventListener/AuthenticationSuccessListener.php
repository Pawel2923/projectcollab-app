<?php

namespace App\EventListener;

use App\Entity\User;
use App\Util\UtcDateTime;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationSuccessEvent;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Jwt\Grant;

readonly class AuthenticationSuccessListener
{
    public function __construct(
        private HubInterface $mercureHub,
        private RequestStack $requestStack,
        private string $cookieDomain = '',
    ) {
    }

    /**
     * Sets the Mercure authorization cookie on every successful JWT authentication.
     *
     * The access-token cookie is handled automatically by LexikJWT via `set_cookies` config.
     * The refresh-token cookie is handled automatically by gesdinet via `cookie:` config.
     *
     * @throws \DateMalformedStringException
     */
    public function onAuthenticationSuccess(AuthenticationSuccessEvent $event): void
    {
        $request = $this->requestStack->getCurrentRequest();
        $isSecure = $request?->isSecure() ?? false;
        $now = UtcDateTime::now();
        $domain = $this->cookieDomain !== '' ? $this->cookieDomain : null;

        $user = $event->getUser();
        if (!$user instanceof User || $user->getId() === null) {
            return;
        }

        $cookieName = $this->mercureHub->getCookieName();

        if ($user->isVerified() !== true) {
            $mercureCookieNames = array_unique(array_filter([
                $cookieName,
                '__Secure-mercure_access_token',
                'mercure_access_token',
                'mercureAuthorization',
            ]));

            foreach ($mercureCookieNames as $clearName) {
                $clearSecure = $isSecure || str_starts_with($clearName, '__Secure-') || str_starts_with($clearName, '__Host-');
                $event->getResponse()->headers->setCookie(
                    Cookie::create($clearName, '', 1, '/', $domain, $clearSecure, true, false, Cookie::SAMESITE_LAX)
                );
            }

            return;
        }

        // ── Mercure authorization cookie (Mercure 1.0 RFC 9068) ──────────
        $tokenFactory = $this->mercureHub->getFactory();
        if ($tokenFactory === null) {
            return;
        }

        $userId = $user->getId();
        $expiresAt = $now->modify('+15 minutes');
        $claims = [
            'exp' => $expiresAt,
            'sub' => 'user:'.$userId,
        ];

        $mercureToken = $tokenFactory->create(
            [new Grant([Grant::ACTION_SUBSCRIBE], ['urlpattern' => [sprintf('/users/%d/*', $userId)]])],
            $claims,
        );

        $cookieSecure = $isSecure || str_starts_with($cookieName, '__Secure-') || str_starts_with($cookieName, '__Host-');

        $event->getResponse()->headers->setCookie(new Cookie(
            name: $cookieName,
            value: $mercureToken,
            expire: $expiresAt,
            path: '/',
            domain: $domain,
            secure: $cookieSecure,
            httpOnly: true,
            sameSite: Cookie::SAMESITE_LAX,
        ));
    }
}
