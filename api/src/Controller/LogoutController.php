<?php

namespace App\Controller;

use Doctrine\ORM\EntityManagerInterface;
use Gesdinet\JWTRefreshTokenBundle\Entity\RefreshToken as GesdinetRefreshToken;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Routing\Attribute\Route;
use Throwable;

#[Route('/core-api')]
final class LogoutController extends AbstractController
{
    public function __construct(
        private readonly LoggerInterface $logger,
        private readonly string $cookieDomain = '',
        private readonly ?HubInterface $mercureHub = null,
    ) {
    }

    #[Route(path: '/auth/logout', name: 'auth_logout', methods: ['POST'])]
    public function __invoke(Request $request, EntityManagerInterface $em): Response
    {
        // ── Resolve refresh token ────────────────────────────────────────
        // SPA/browser clients send the refresh_token cookie automatically
        // because it is issued with Path=/core-api/auth (covering /auth/refresh and /auth/logout).
        // Non-browser/API clients may pass refresh_token in the JSON body when the cookie is absent.
        $refreshToken = $request->cookies->get('refresh_token');
        if (!is_string($refreshToken) || $refreshToken === '') {
            $rawContent = $request->getContent();
            if ($rawContent !== '') {
                try {
                    $decoded = json_decode($rawContent, true, 512, JSON_THROW_ON_ERROR);
                    if (is_array($decoded) && is_string($decoded['refresh_token'] ?? null) && $decoded['refresh_token'] !== '') {
                        $refreshToken = $decoded['refresh_token'];
                    }
                } catch (Throwable) {
                    // Ignore malformed JSON body during logout; still clear cookies.
                }
            }
        }

        // ── Revoke refresh token in database ─────────────────────────────
        if (is_string($refreshToken) && $refreshToken !== '') {
            try {
                $entityClass = class_exists(\App\Entity\RefreshToken::class)
                    ? \App\Entity\RefreshToken::class
                    : GesdinetRefreshToken::class;
                $repo   = $em->getRepository($entityClass);
                $entity = $repo->findOneBy(['refreshToken' => $refreshToken]);

                if ($entity !== null) {
                    $em->remove($entity);
                    $em->flush();
                }
            } catch (Throwable $e) {
                // For security, do not leak details. Proceed with cookie clearing regardless.
                $this->logger->error('Error during logout: ' . $e->getMessage());
            }
        }

        $response = new Response(null, Response::HTTP_NO_CONTENT);
        $isSecure = $request->isSecure();
        $domain   = $this->cookieDomain !== '' ? $this->cookieDomain : null;

        // ── Clear access-token & Mercure cookies ──────────────────────────
        $response->headers->setCookie(
            Cookie::create('token', '', 1, '/', $domain, $isSecure, true, false, Cookie::SAMESITE_LAX)
        );
        $mercureCookieNames = array_unique(array_filter([
            $this->mercureHub?->getCookieName(),
            '__Secure-mercure_access_token',
            'mercure_access_token',
            'mercureAuthorization',
        ]));
        foreach ($mercureCookieNames as $cookieName) {
            $cookieSecure = $isSecure || str_starts_with($cookieName, '__Secure-') || str_starts_with($cookieName, '__Host-');
            $response->headers->setCookie(
                Cookie::create($cookieName, '', 1, '/', $domain, $cookieSecure, true, false, Cookie::SAMESITE_LAX)
            );
        }

        // ── Clear refresh-token cookie ────────────────────────────────────
        // Must use the same path/domain as when the cookie was set.
        // Clear both the current /core-api/auth path and legacy /core-api/auth/refresh path.
        $response->headers->setCookie(
            Cookie::create('refresh_token', '', 1, '/core-api/auth', $domain, $isSecure, true, false, Cookie::SAMESITE_LAX)
        );
        $response->headers->setCookie(
            Cookie::create('refresh_token', '', 1, '/core-api/auth/refresh', $domain, $isSecure, true, false, Cookie::SAMESITE_LAX)
        );

        return $response;
    }
}
