<?php

namespace App\Security\OAuth;

use App\DTO\Auth\OAuthUserdata;
use App\Exception\OAuthException;
use App\Security\ProviderService;
use League\OAuth2\Client\Token\AccessToken;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\RedirectResponse;
use TheNetworg\OAuth2\Client\Provider\Azure;
use Throwable;

final readonly class MicrosoftEntraOAuthProviderHandler implements OAuthProviderHandlerInterface
{
    public const string PROVIDER_KEY = 'microsoft-entra-id';

    /** @var list<string> */
    private const array SCOPES = [
        'openid',
        'profile',
        'email',
        'offline_access',
        'Calendars.ReadWrite',
    ];

    public function __construct(
        private ProviderService $providerService,
        #[Autowire(env: 'MICROSOFT_CLIENT_ID')]
        private string $clientId = '',
        #[Autowire(env: 'MICROSOFT_CLIENT_SECRET')]
        private string $clientSecret = '',
        #[Autowire(env: 'MICROSOFT_TENANT_ID')]
        private string $tenantId = '',
    ) {
    }

    public function getProviderKey(): string
    {
        return self::PROVIDER_KEY;
    }

    public function createAuthorizationRedirect(string $state, string $redirectUri): RedirectResponse
    {
        $this->assertConfigured();

        $client = $this->providerService->getProviderClient(self::PROVIDER_KEY);
        $this->resetAzureTenant($client->getOAuth2Provider());

        return $client->redirect(self::SCOPES, [
            'state' => $state,
            'redirect_uri' => $redirectUri,
            'prompt' => 'consent',
        ]);
    }

    public function exchangeAuthorizationCode(string $code, string $redirectUri): OAuthExchangedIdentity
    {
        $this->assertConfigured();

        try {
            $client = $this->providerService->getProviderClient(self::PROVIDER_KEY);
            $oauthProvider = $client->getOAuth2Provider();
            $this->resetAzureTenant($oauthProvider);

            $accessToken = $oauthProvider->getAccessToken('authorization_code', [
                'code' => $code,
                'redirect_uri' => $redirectUri,
            ]);

            if (!$accessToken instanceof AccessToken) {
                throw OAuthException::callbackFailed('Unexpected Microsoft access token type');
            }

            $resourceOwner = $client->fetchUserFromToken($accessToken);
            $userData = new OAuthUserdata()->fromResourceOwner($resourceOwner);
            $rawData = $userData->toArray();

            $isEmailVerified = !array_key_exists('email_verified', $rawData) || $rawData['email_verified'] === true;

            return new OAuthExchangedIdentity(
                userData: $userData,
                isEmailVerified: $isEmailVerified,
                accessToken: $accessToken->getToken(),
                refreshToken: $accessToken->getRefreshToken(),
                expiresAt: $accessToken->getExpires(),
            );
        } catch (OAuthException $exception) {
            throw $exception;
        } catch (Throwable $exception) {
            throw OAuthException::callbackFailed('Microsoft OAuth code exchange failed: ' . $exception->getMessage(), $exception);
        }
    }

    private function resetAzureTenant(object $oauthProvider): void
    {
        if ($oauthProvider instanceof Azure) {
            $configuredTenant = trim($this->tenantId);
            $oauthProvider->tenant = $configuredTenant !== '' ? $configuredTenant : 'common';
        }
    }

    private function assertConfigured(): void
    {
        if (trim($this->clientId) === '' || trim($this->clientSecret) === '') {
            throw OAuthException::configuration('Microsoft OAuth client credentials are not configured');
        }
    }
}
