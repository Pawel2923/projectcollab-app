<?php

namespace App\Tests\Security\OAuth;

use App\Exception\OAuthException;
use App\Security\OAuth\MicrosoftEntraOAuthProviderHandler;
use App\Security\ProviderService;
use KnpU\OAuth2ClientBundle\Client\ClientRegistry;
use KnpU\OAuth2ClientBundle\Client\OAuth2ClientInterface;
use League\OAuth2\Client\Token\AccessToken;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;
use Symfony\Contracts\HttpClient\ResponseInterface;
use TheNetworg\OAuth2\Client\Provider\Azure;
use TheNetworg\OAuth2\Client\Provider\AzureResourceOwner;
use TheNetworg\OAuth2\Client\Token\AccessToken as AzureAccessToken;

final class MicrosoftEntraOAuthProviderHandlerTest extends TestCase
{
    public function testCreateAuthorizationRedirectBuildsCleanV2UrlWithoutApprovalPrompt(): void
    {
        $azureProvider = $this->createMock(Azure::class);
        $azureProvider->expects(self::once())
            ->method('getAuthorizationUrl')
            ->with([
                'state' => 'signed-state',
                'redirect_uri' => 'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
                'scope' => [
                    'openid',
                    'profile',
                    'email',
                    'User.Read',
                ],
                'prompt' => 'select_account',
            ])
            ->willReturn(
                'https://login.microsoftonline.com/tenant-123/oauth2/v2.0/authorize?state=signed-state&prompt=select_account&approval_prompt=auto&client_id=ms-client',
            );

        $client = $this->createStub(OAuth2ClientInterface::class);
        $client->method('getOAuth2Provider')->willReturn($azureProvider);

        $registry = $this->createStub(ClientRegistry::class);
        $registry->method('getClient')->willReturnMap([['microsoft-entra-id', $client]]);

        $handler = new MicrosoftEntraOAuthProviderHandler(
            new ProviderService($registry, null, 'tenant-123'),
            $this->createStub(HttpClientInterface::class),
            $this->createStub(LoggerInterface::class),
            clientId: 'ms-client',
            clientSecret: 'ms-secret',
            tenantId: 'tenant-123',
        );

        $response = $handler->createAuthorizationRedirect(
            'signed-state',
            'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
        );

        self::assertSame(
            'https://login.microsoftonline.com/tenant-123/oauth2/v2.0/authorize?state=signed-state&prompt=select_account&client_id=ms-client',
            $response->getTargetUrl(),
        );
    }

    public function testCreateAuthorizationRedirectIncludesCalendarScopesWhenRequested(): void
    {
        $azureProvider = $this->createMock(Azure::class);
        $azureProvider->expects(self::once())
            ->method('getAuthorizationUrl')
            ->with([
                'state' => 'signed-state',
                'redirect_uri' => 'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
                'scope' => [
                    'openid',
                    'profile',
                    'email',
                    'offline_access',
                    'User.Read',
                    'Calendars.ReadWrite',
                ],
                'prompt' => 'select_account',
            ])
            ->willReturn('https://login.microsoftonline.com/tenant-123/oauth2/v2.0/authorize?state=signed-state');

        $client = $this->createStub(OAuth2ClientInterface::class);
        $client->method('getOAuth2Provider')->willReturn($azureProvider);

        $registry = $this->createStub(ClientRegistry::class);
        $registry->method('getClient')->willReturnMap([['microsoft-entra-id', $client]]);

        $handler = new MicrosoftEntraOAuthProviderHandler(
            new ProviderService($registry, null, 'tenant-123'),
            $this->createStub(HttpClientInterface::class),
            $this->createStub(LoggerInterface::class),
            clientId: 'ms-client',
            clientSecret: 'ms-secret',
            tenantId: 'tenant-123',
        );

        $response = $handler->createAuthorizationRedirect(
            'signed-state',
            'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
            includeCalendarScopes: true,
        );

        self::assertSame(
            'https://login.microsoftonline.com/tenant-123/oauth2/v2.0/authorize?state=signed-state',
            $response->getTargetUrl(),
        );
    }

    public function testThrowsConfigurationExceptionWhenCredentialsAreMissing(): void
    {
        $handler = new MicrosoftEntraOAuthProviderHandler(
            new ProviderService($this->createStub(ClientRegistry::class)),
            $this->createStub(HttpClientInterface::class),
            $this->createStub(LoggerInterface::class),
            clientId: '',
            clientSecret: '',
        );

        try {
            $handler->createAuthorizationRedirect('state', 'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback');
            self::fail('Expected OAuthException::configuration()');
        } catch (OAuthException $exception) {
            self::assertSame(OAuthException::ERROR_CONFIGURATION, $exception->getErrorCode());
        }
    }

    public function testExchangeCodeUsesPreferredUsernameWithoutCallingGraph(): void
    {
        $accessToken = new AccessToken([
            'access_token' => 'ms-access-token',
            'refresh_token' => 'ms-refresh-token',
            'expires' => 1_800_000_000,
        ]);

        $azureProvider = $this->createMock(Azure::class);
        $azureProvider->expects(self::once())
            ->method('getAccessToken')
            ->with('authorization_code', [
                'code' => 'ms-auth-code',
                'redirect_uri' => 'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
                'scope' => [
                    'openid',
                    'profile',
                    'email',
                    'User.Read',
                ],
            ])
            ->willReturn($accessToken);

        $owner = new AzureResourceOwner([
            'oid' => 'entra-oid-777',
            'preferred_username' => 'alice@contoso.onmicrosoft.com',
            'name' => 'Alice Contoso',
            'email_verified' => true,
            'tid' => 'tenant-123',
        ], $this->createStub(AzureAccessToken::class));

        $client = $this->createStub(OAuth2ClientInterface::class);
        $client->method('getOAuth2Provider')->willReturn($azureProvider);
        $client->method('fetchUserFromToken')->willReturnMap([[$accessToken, $owner]]);

        $registry = $this->createStub(ClientRegistry::class);
        $registry->method('getClient')->willReturnMap([['microsoft-entra-id', $client]]);

        $graphClient = $this->createMock(HttpClientInterface::class);
        $graphClient->expects(self::never())->method('request');

        $handler = new MicrosoftEntraOAuthProviderHandler(
            new ProviderService($registry, null, 'tenant-123'),
            $graphClient,
            $this->createStub(LoggerInterface::class),
            clientId: 'ms-client',
            clientSecret: 'ms-secret',
            tenantId: 'tenant-123',
        );

        $identity = $handler->exchangeAuthorizationCode(
            'ms-auth-code',
            'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
        );

        self::assertSame('entra-oid-777', $identity->userData->getId());
        self::assertSame('alice@contoso.onmicrosoft.com', $identity->userData->getEmail());
        self::assertSame('Alice Contoso', $identity->userData->getName());
        self::assertTrue($identity->isEmailVerified);
        self::assertSame('ms-access-token', $identity->accessToken);
        self::assertSame('ms-refresh-token', $identity->refreshToken);
    }

    public function testExchangeCodeFallsBackToMicrosoftGraphWhenIdTokenHasNoEmail(): void
    {
        $accessToken = new AccessToken([
            'access_token' => 'ms-access-token',
            'refresh_token' => 'ms-refresh-token',
            'expires' => 1_800_000_000,
        ]);

        $azureProvider = $this->createStub(Azure::class);
        $azureProvider->method('getAccessToken')->willReturn($accessToken);

        $owner = new AzureResourceOwner([
            'oid' => 'entra-oid-888',
            'xms_edov' => true,
            'tid' => 'tenant-123',
        ], $this->createStub(AzureAccessToken::class));

        $client = $this->createStub(OAuth2ClientInterface::class);
        $client->method('getOAuth2Provider')->willReturn($azureProvider);
        $client->method('fetchUserFromToken')->willReturn($owner);

        $registry = $this->createStub(ClientRegistry::class);
        $registry->method('getClient')->willReturnMap([['microsoft-entra-id', $client]]);

        $graphResponse = $this->createStub(ResponseInterface::class);
        $graphResponse->method('toArray')->willReturn([
            'id' => 'graph-id',
            'displayName' => 'Guest User',
            'mail' => null,
            'otherMails' => ['guest@partner.com'],
            'userPrincipalName' => 'guest_partner.com#EXT#@contoso.onmicrosoft.com',
        ]);

        $graphClient = $this->createMock(HttpClientInterface::class);
        $graphClient->expects(self::once())
            ->method('request')
            ->with(
                'GET',
                'me?$select=id,displayName,mail,userPrincipalName,otherMails',
                ['auth_bearer' => 'ms-access-token'],
            )
            ->willReturn($graphResponse);

        $handler = new MicrosoftEntraOAuthProviderHandler(
            new ProviderService($registry, null, 'tenant-123'),
            $graphClient,
            $this->createStub(LoggerInterface::class),
            clientId: 'ms-client',
            clientSecret: 'ms-secret',
            tenantId: 'tenant-123',
        );

        $identity = $handler->exchangeAuthorizationCode(
            'ms-auth-code',
            'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
        );

        self::assertSame('guest@partner.com', $identity->userData->getEmail());
        self::assertSame('Guest User', $identity->userData->getName());
        self::assertTrue($identity->isEmailVerified);
    }

    public function testOrganizationsTenantModeRejectsConsumerMsaTokens(): void
    {
        $accessToken = new AccessToken([
            'access_token' => 'ms-access-token',
            'expires' => 1_800_000_000,
        ]);

        $azureProvider = $this->createStub(Azure::class);
        $azureProvider->method('getAccessToken')->willReturn($accessToken);

        $owner = new AzureResourceOwner([
            'oid' => 'msa-oid-1',
            'email' => 'personal@outlook.com',
            'tid' => '9188040d-6c67-4c5b-b112-36a304b66dad',
        ], $this->createStub(AzureAccessToken::class));

        $client = $this->createStub(OAuth2ClientInterface::class);
        $client->method('getOAuth2Provider')->willReturn($azureProvider);
        $client->method('fetchUserFromToken')->willReturn($owner);

        $registry = $this->createStub(ClientRegistry::class);
        $registry->method('getClient')->willReturnMap([['microsoft-entra-id', $client]]);

        $handler = new MicrosoftEntraOAuthProviderHandler(
            new ProviderService($registry, null, 'organizations'),
            $this->createStub(HttpClientInterface::class),
            $this->createStub(LoggerInterface::class),
            clientId: 'ms-client',
            clientSecret: 'ms-secret',
            tenantId: 'organizations',
        );

        try {
            $handler->exchangeAuthorizationCode(
                'ms-auth-code',
                'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
            );
            self::fail('Expected OAuthException::accessDenied()');
        } catch (OAuthException $exception) {
            self::assertSame(OAuthException::ERROR_ACCESS_DENIED, $exception->getErrorCode());
        }
    }

    public function testMarksEmailUnverifiedWhenXmsEdovIsFalse(): void
    {
        $accessToken = new AccessToken([
            'access_token' => 'ms-access-token',
            'expires' => 1_800_000_000,
        ]);

        $azureProvider = $this->createStub(Azure::class);
        $azureProvider->method('getAccessToken')->willReturn($accessToken);

        $owner = new AzureResourceOwner([
            'oid' => 'entra-oid-999',
            'email' => 'unverified@example.com',
            'xms_edov' => false,
            'tid' => 'tenant-123',
        ], $this->createStub(AzureAccessToken::class));

        $client = $this->createStub(OAuth2ClientInterface::class);
        $client->method('getOAuth2Provider')->willReturn($azureProvider);
        $client->method('fetchUserFromToken')->willReturn($owner);

        $registry = $this->createStub(ClientRegistry::class);
        $registry->method('getClient')->willReturnMap([['microsoft-entra-id', $client]]);

        $handler = new MicrosoftEntraOAuthProviderHandler(
            new ProviderService($registry, null, 'tenant-123'),
            $this->createStub(HttpClientInterface::class),
            $this->createStub(LoggerInterface::class),
            clientId: 'ms-client',
            clientSecret: 'ms-secret',
            tenantId: 'tenant-123',
        );

        $identity = $handler->exchangeAuthorizationCode(
            'ms-auth-code',
            'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
        );

        self::assertFalse($identity->isEmailVerified);
    }

    public function testFailsClosedWhenEmailVerificationClaimsAreMissing(): void
    {
        $accessToken = new AccessToken([
            'access_token' => 'ms-access-token',
            'expires' => 1_800_000_000,
        ]);

        $azureProvider = $this->createStub(Azure::class);
        $azureProvider->method('getAccessToken')->willReturn($accessToken);

        $owner = new AzureResourceOwner([
            'oid' => 'entra-oid-missing-claims',
            'email' => 'unverified@example.com',
            'tid' => 'tenant-123',
        ], $this->createStub(AzureAccessToken::class));

        $client = $this->createStub(OAuth2ClientInterface::class);
        $client->method('getOAuth2Provider')->willReturn($azureProvider);
        $client->method('fetchUserFromToken')->willReturn($owner);

        $registry = $this->createStub(ClientRegistry::class);
        $registry->method('getClient')->willReturnMap([['microsoft-entra-id', $client]]);

        $handler = new MicrosoftEntraOAuthProviderHandler(
            new ProviderService($registry, null, 'tenant-123'),
            $this->createStub(HttpClientInterface::class),
            $this->createStub(LoggerInterface::class),
            clientId: 'ms-client',
            clientSecret: 'ms-secret',
            tenantId: 'tenant-123',
        );

        $identity = $handler->exchangeAuthorizationCode(
            'ms-auth-code',
            'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
        );

        self::assertFalse($identity->isEmailVerified);
    }

    public function testAcceptsNumericAndStringOneForXmsEdov(): void
    {
        foreach ([1, '1'] as $claimValue) {
            $accessToken = new AccessToken([
                'access_token' => 'ms-access-token',
                'expires' => 1_800_000_000,
            ]);

            $azureProvider = $this->createStub(Azure::class);
            $azureProvider->method('getAccessToken')->willReturn($accessToken);

            $owner = new AzureResourceOwner([
                'oid' => 'entra-oid-edov',
                'email' => 'verified@example.com',
                'xms_edov' => $claimValue,
                'tid' => 'tenant-123',
            ], $this->createStub(AzureAccessToken::class));

            $client = $this->createStub(OAuth2ClientInterface::class);
            $client->method('getOAuth2Provider')->willReturn($azureProvider);
            $client->method('fetchUserFromToken')->willReturn($owner);

            $registry = $this->createStub(ClientRegistry::class);
            $registry->method('getClient')->willReturnMap([['microsoft-entra-id', $client]]);

            $handler = new MicrosoftEntraOAuthProviderHandler(
                new ProviderService($registry, null, 'tenant-123'),
                $this->createStub(HttpClientInterface::class),
                $this->createStub(LoggerInterface::class),
                clientId: 'ms-client',
                clientSecret: 'ms-secret',
                tenantId: 'tenant-123',
            );

            $identity = $handler->exchangeAuthorizationCode(
                'ms-auth-code',
                'https://localhost/core-api/auth/oauth/microsoft-entra-id/callback',
            );

            self::assertTrue($identity->isEmailVerified);
        }
    }
}
