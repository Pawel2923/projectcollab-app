<?php

namespace App\Tests\Security\OAuth;

use App\Security\OAuth\OAuthRedirectUrlResolver;
use App\Util\UrlManagerInterface;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Routing\Generator\UrlGeneratorInterface;

final class OAuthRedirectUrlResolverTest extends TestCase
{
    private function createResolver(
        string $backendUrl = 'https://localhost/core-api',
        string $frontendUrl = 'https://localhost',
    ): OAuthRedirectUrlResolver {
        $urlManager = $this->createStub(UrlManagerInterface::class);
        $urlManager->method('getBackendUrl')->willReturn($backendUrl);
        $urlManager->method('getFrontendUrl')->willReturn($frontendUrl);

        $urlGenerator = $this->createStub(UrlGeneratorInterface::class);
        $urlGenerator
            ->method('generate')
            ->willReturnCallback(static fn (string $name, array $params): string => sprintf('/core-api/auth/oauth/%s/callback', $params['provider']));

        return new OAuthRedirectUrlResolver($urlManager, $urlGenerator);
    }

    public function testBuildsCanonicalCallbackUrlFromBackendOrigin(): void
    {
        $resolver = $this->createResolver('https://localhost/core-api', 'https://localhost');

        self::assertSame(
            'https://localhost/core-api/auth/oauth/google/callback',
            $resolver->getCallbackUrl('google'),
        );
        self::assertSame(
            'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
            $resolver->getCallbackUrl('microsoft-entra-id'),
        );
    }

    public function testPreservesCustomPortInCallbackUrl(): void
    {
        $resolver = $this->createResolver('https://example.com:8443/core-api', 'https://example.com:8443');

        self::assertSame(
            'https://example.com:8443/core-api/auth/oauth/google/callback',
            $resolver->getCallbackUrl('google'),
        );
    }

    public function testSanitizesValidDeepLinkAndStripsDuplicateSubpathBasePath(): void
    {
        $rootResolver = $this->createResolver();
        self::assertSame('/organizations/42/projects/7?tab=list', $rootResolver->sanitizeTargetRedirect('/organizations/42/projects/7?tab=list'));
        self::assertSame('https://localhost/organizations/42', $rootResolver->buildFrontendSuccessUrl('/organizations/42'));

        $subpathResolver = $this->createResolver('https://localhost/core-api', 'https://localhost/app');
        self::assertSame('/organizations/42', $subpathResolver->sanitizeTargetRedirect('/app/organizations/42'));
        self::assertSame('https://localhost/app/organizations/42', $subpathResolver->buildFrontendSuccessUrl('/app/organizations/42'));
    }

    public function testRejectsOpenRedirectsAndAuthLoopTargets(): void
    {
        $resolver = $this->createResolver();

        self::assertSame('/organizations', $resolver->sanitizeTargetRedirect('https://evil.com/phish'));
        self::assertSame('/organizations', $resolver->sanitizeTargetRedirect('//evil.com/phish'));
        self::assertSame('/organizations', $resolver->sanitizeTargetRedirect('/\\evil.com'));
        self::assertSame('/organizations', $resolver->sanitizeTargetRedirect('/signin'));
        self::assertSame('/organizations', $resolver->sanitizeTargetRedirect('/signup'));
        self::assertSame('/organizations', $resolver->sanitizeTargetRedirect('/'));
        self::assertSame('/organizations', $resolver->sanitizeTargetRedirect(null));
    }

    public function testBuildsFrontendErrorUrlForSignInAndSignUpOrigins(): void
    {
        $resolver = $this->createResolver();

        self::assertSame(
            'https://localhost/signin?error=AccessDenied',
            $resolver->buildFrontendErrorUrl('AccessDenied'),
        );
        self::assertSame(
            'https://localhost/signup?error=Configuration&redirectUrl=%2Forganizations%2Fjoin%2Fabc',
            $resolver->buildFrontendErrorUrl('Configuration', 'signup', '/organizations/join/abc'),
        );
    }
}
