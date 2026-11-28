<?php

namespace App\EventListener;

use DateMalformedStringException;
use DateTimeImmutable;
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
     * Both `token` and `refresh_token` are kept in the JSON response body for backward
     * compatibility with the /frontend Next.js application.
     * @deprecated Body tokens will be removed once /frontend is fully migrated to /spa.
     *
     * @throws DateMalformedStringException
     */
    public function onAuthenticationSuccess(AuthenticationSuccessEvent $event): void
    {
        $request  = $this->requestStack->getCurrentRequest();
        $isSecure = $request?->isSecure() ?? false;
        $now      = new DateTimeImmutable();
        $domain   = $this->cookieDomain !== '' ? $this->cookieDomain : null;

        // ── Mercure authorization cookie (Mercure 1.0 RFC 9068) ──────────
        $tokenFactory = $this->mercureHub->getFactory();
        if ($tokenFactory === null) {
            return;
        }

        $expiresAt      = $now->modify('+1 hour');
        $claims         = ['exp' => $expiresAt];
        $userIdentifier = $event->getUser()->getUserIdentifier();
        if ($userIdentifier !== '') {
            $claims['sub'] = $userIdentifier;
        }

        $mercureToken = $tokenFactory->create(
            [new Grant([Grant::ACTION_SUBSCRIBE], ['*'])],
            $claims,
        );

        $cookieName = $this->mercureHub->getCookieName();
        $cookieSecure = $isSecure || str_starts_with($cookieName, '__Secure-') || str_starts_with($cookieName, '__Host-');

        $event->getResponse()->headers->setCookie(new Cookie(
            name:     $cookieName,
            value:    $mercureToken,
            expire:   $expiresAt,
            path:     '/',
            domain:   $domain,
            secure:   $cookieSecure,
            httpOnly: true,
            sameSite: Cookie::SAMESITE_LAX,
        ));
    }
}
