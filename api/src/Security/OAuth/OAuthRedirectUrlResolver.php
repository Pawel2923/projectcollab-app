<?php

namespace App\Security\OAuth;

use App\Util\UrlManagerInterface;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;

final readonly class OAuthRedirectUrlResolver
{
    public const string DEFAULT_REDIRECT_PATH = '/organizations';

    /** @var list<string> */
    private const array AUTH_LOOP_PATHS = [
        '/',
        '/email-verified',
        '/logout',
        '/signin',
        '/signup',
        '/verify-email',
        '/verify-email/verify',
        '/reset-password',
        '/reset-password/form',
        '/reset-password/sent',
    ];

    public function __construct(
        private UrlManagerInterface $urlManager,
        private UrlGeneratorInterface $urlGenerator,
    ) {
    }

    public function getCallbackUrl(string $provider): string
    {
        $callbackPath = $this->urlGenerator->generate(
            'auth_oauth_callback',
            ['provider' => $provider],
            UrlGeneratorInterface::ABSOLUTE_PATH,
        );

        $publicOrigin = $this->extractOrigin($this->urlManager->getBackendUrl())
            ?? $this->extractOrigin($this->urlManager->getFrontendUrl());

        if ($publicOrigin === null) {
            return $this->urlGenerator->generate(
                'auth_oauth_callback',
                ['provider' => $provider],
                UrlGeneratorInterface::ABSOLUTE_URL,
            );
        }

        return $publicOrigin . $callbackPath;
    }

    public function sanitizeOrigin(?string $origin): string
    {
        return $origin === 'signup' ? 'signup' : 'signin';
    }

    public function sanitizeTargetRedirect(?string $redirectUrl): string
    {
        if ($redirectUrl === null) {
            return self::DEFAULT_REDIRECT_PATH;
        }

        $trimmed = trim($redirectUrl);
        if (
            $trimmed === ''
            || !str_starts_with($trimmed, '/')
            || str_starts_with($trimmed, '//')
            || str_contains($trimmed, '\\')
            || preg_match('/[\x00-\x1F\x7F]/', $trimmed) === 1
        ) {
            return self::DEFAULT_REDIRECT_PATH;
        }

        $frontendBasePath = rtrim((string) parse_url($this->urlManager->getFrontendUrl(), PHP_URL_PATH), '/');
        if ($frontendBasePath !== '' && $frontendBasePath !== '/') {
            if ($trimmed === $frontendBasePath) {
                $trimmed = '/';
            } elseif (str_starts_with($trimmed, $frontendBasePath . '/')) {
                $trimmed = substr($trimmed, strlen($frontendBasePath));
            }
        }

        $pathOnly = parse_url($trimmed, PHP_URL_PATH);
        if (!is_string($pathOnly) || $pathOnly === '') {
            return self::DEFAULT_REDIRECT_PATH;
        }

        $normalizedPath = $pathOnly === '/' ? '/' : rtrim($pathOnly, '/');
        if (in_array($normalizedPath, self::AUTH_LOOP_PATHS, true)) {
            return self::DEFAULT_REDIRECT_PATH;
        }

        return $trimmed;
    }

    public function buildFrontendSuccessUrl(?string $redirectUrl): string
    {
        $frontendBaseUrl = rtrim($this->urlManager->getFrontendUrl(), '/');
        $targetPath = $this->sanitizeTargetRedirect($redirectUrl);

        return $frontendBaseUrl . $targetPath;
    }

    public function buildFrontendErrorUrl(
        string $errorCode,
        ?string $origin = 'signin',
        ?string $redirectUrl = null,
    ): string {
        $frontendBaseUrl = rtrim($this->urlManager->getFrontendUrl(), '/');
        $originPath = '/' . $this->sanitizeOrigin($origin);

        $params = ['error' => $errorCode];
        $sanitizedRedirect = $this->sanitizeTargetRedirect($redirectUrl);
        if ($redirectUrl !== null && $sanitizedRedirect !== self::DEFAULT_REDIRECT_PATH) {
            $params['redirectUrl'] = $sanitizedRedirect;
        }

        return $frontendBaseUrl . $originPath . '?' . http_build_query($params);
    }

    public function buildFrontendCalendarCallbackUrl(
        ?string $redirectUrl,
        ?string $connectedProvider = null,
        ?string $errorCode = null,
    ): string {
        $frontendBaseUrl = rtrim($this->urlManager->getFrontendUrl(), '/');
        $targetPath = $this->sanitizeTargetRedirect($redirectUrl);

        $parts = parse_url($targetPath);
        $path = is_array($parts) && is_string($parts['path'] ?? null) ? $parts['path'] : self::DEFAULT_REDIRECT_PATH;
        $queryParams = [];
        if (is_array($parts) && is_string($parts['query'] ?? null)) {
            parse_str($parts['query'], $queryParams);
        }

        unset($queryParams['calendarConnected'], $queryParams['calendarError']);

        if ($connectedProvider !== null && $connectedProvider !== '') {
            $queryParams['calendarConnected'] = $connectedProvider;
        } elseif ($errorCode !== null && $errorCode !== '') {
            $queryParams['calendarError'] = $errorCode;
        }

        $query = http_build_query($queryParams);

        return $frontendBaseUrl . $path . ($query !== '' ? '?' . $query : '');
    }

    private function extractOrigin(string $url): ?string
    {
        $parts = parse_url($url);
        if (!is_array($parts) || empty($parts['scheme']) || empty($parts['host'])) {
            return null;
        }

        $origin = $parts['scheme'] . '://' . $parts['host'];
        if (isset($parts['port'])) {
            $origin .= ':' . $parts['port'];
        }

        return $origin;
    }
}
