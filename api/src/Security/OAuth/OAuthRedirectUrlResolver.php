<?php

namespace App\Security\OAuth;

use App\Util\UrlManagerInterface;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;
use Uri\Rfc3986\Uri;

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

        $frontendBasePath = rtrim(Uri::parse($this->urlManager->getFrontendUrl())?->getRawPath() ?? '', '/');
        if ($frontendBasePath !== '' && $frontendBasePath !== '/') {
            if ($trimmed === $frontendBasePath) {
                $trimmed = '/';
            } elseif (str_starts_with($trimmed, $frontendBasePath . '/')) {
                $trimmed = substr($trimmed, strlen($frontendBasePath));
            }
        }

        $pathOnly = Uri::parse($trimmed)?->getRawPath();
        if ($pathOnly === null || $pathOnly === '') {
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

        $targetUri = Uri::parse($targetPath);
        $rawPath = $targetUri?->getRawPath();
        $path = ($rawPath !== null && $rawPath !== '') ? $rawPath : self::DEFAULT_REDIRECT_PATH;
        $queryParams = [];
        $rawQuery = $targetUri?->getRawQuery();
        if ($rawQuery !== null) {
            parse_str($rawQuery, $queryParams);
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
        $uri = Uri::parse($url);
        $scheme = $uri?->getRawScheme();
        $host = $uri?->getRawHost();
        if ($scheme === null || $scheme === '' || $host === null || $host === '') {
            return null;
        }

        $origin = $scheme . '://' . $host;
        $port = $uri->getPort();
        if ($port !== null) {
            $origin .= ':' . $port;
        }

        return $origin;
    }
}
