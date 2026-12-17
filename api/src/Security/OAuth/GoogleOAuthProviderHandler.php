<?php

namespace App\Security\OAuth;

use App\DTO\Auth\OAuthUserdata;
use App\Exception\OAuthException;
use App\Security\ProviderService;
use League\OAuth2\Client\Token\AccessToken;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Throwable;

final readonly class GoogleOAuthProviderHandler implements OAuthProviderHandlerInterface
{
    public const string PROVIDER_KEY = 'google';

    /** @var list<string> */
    private const array SIGN_IN_SCOPES = [
        'openid',
        'email',
        'profile',
    ];

    /** @var list<string> */
    private const array CALENDAR_SCOPES = [
        'openid',
        'email',
        'profile',
        'https://www.googleapis.com/auth/calendar.events',
    ];

    public function __construct(
        private ProviderService $providerService,
        #[Autowire(env: 'GOOGLE_CLIENT_ID')]
        private string $clientId = '',
        #[Autowire(env: 'GOOGLE_CLIENT_SECRET')]
        private string $clientSecret = '',
    ) {
    }

    public function getProviderKey(): string
    {
        return self::PROVIDER_KEY;
    }

    public function createAuthorizationRedirect(string $state, string $redirectUri, bool $includeCalendarScopes = false): RedirectResponse
    {
        $this->assertConfigured();

        $client = $this->providerService->getProviderClient(self::PROVIDER_KEY);
        $scopes = $includeCalendarScopes ? self::CALENDAR_SCOPES : self::SIGN_IN_SCOPES;
        $options = [
            'state' => $state,
            'redirect_uri' => $redirectUri,
        ];

        if ($includeCalendarScopes) {
            $options['access_type'] = 'offline';
            $options['prompt'] = 'consent';
        }

        return $client->redirect($scopes, $options);
    }

    public function exchangeAuthorizationCode(string $code, string $redirectUri, bool $includeCalendarScopes = false): OAuthExchangedIdentity
    {
        $this->assertConfigured();

        try {
            $client = $this->providerService->getProviderClient(self::PROVIDER_KEY);
            $oauthProvider = $client->getOAuth2Provider();

            $accessToken = $oauthProvider->getAccessToken('authorization_code', [
                'code' => $code,
                'redirect_uri' => $redirectUri,
            ]);

            if (!$accessToken instanceof AccessToken) {
                throw OAuthException::callbackFailed('Unexpected Google access token type');
            }

            $resourceOwner = $client->fetchUserFromToken($accessToken);
            $userData = new OAuthUserdata()->fromResourceOwner($resourceOwner);
            $rawData = $userData->toArray();

            return new OAuthExchangedIdentity(
                userData: $userData,
                isEmailVerified: ($rawData['email_verified'] ?? false) === true,
                accessToken: $accessToken->getToken(),
                refreshToken: $accessToken->getRefreshToken(),
                expiresAt: $accessToken->getExpires(),
            );
        } catch (OAuthException $exception) {
            throw $exception;
        } catch (Throwable $exception) {
            throw OAuthException::callbackFailed('Google OAuth code exchange failed: ' . $exception->getMessage(), $exception);
        }
    }

    private function assertConfigured(): void
    {
        if (trim($this->clientId) === '' || trim($this->clientSecret) === '') {
            throw OAuthException::configuration('Google OAuth client credentials are not configured');
        }
    }
}
