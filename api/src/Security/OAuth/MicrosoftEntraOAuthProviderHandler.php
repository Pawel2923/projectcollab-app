<?php

namespace App\Security\OAuth;

use App\DTO\Auth\OAuthUserdata;
use App\Exception\OAuthException;
use App\Security\ProviderService;
use League\OAuth2\Client\Token\AccessToken;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Contracts\HttpClient\HttpClientInterface;
use TheNetworg\OAuth2\Client\Provider\Azure;
use Throwable;

final readonly class MicrosoftEntraOAuthProviderHandler implements OAuthProviderHandlerInterface
{
    public const string PROVIDER_KEY = 'microsoft-entra-id';
    private const string MSA_CONSUMER_TENANT_ID = '9188040d-6c67-4c5b-b112-36a304b66dad';

    /** @var list<string> */
    private const array SIGN_IN_SCOPES = [
        'openid',
        'profile',
        'email',
        'User.Read',
    ];

    /** @var list<string> */
    private const array CALENDAR_SCOPES = [
        'openid',
        'profile',
        'email',
        'offline_access',
        'User.Read',
        'Calendars.ReadWrite',
    ];

    public function __construct(
        private ProviderService $providerService,
        private HttpClientInterface $microsoftGraphClient,
        private LoggerInterface $logger,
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

    public function createAuthorizationRedirect(string $state, string $redirectUri, bool $includeCalendarScopes = false): RedirectResponse
    {
        $this->assertConfigured();

        $client = $this->providerService->getProviderClient(self::PROVIDER_KEY);
        $scopes = $includeCalendarScopes ? self::CALENDAR_SCOPES : self::SIGN_IN_SCOPES;
        $authorizationUrl = $client->getOAuth2Provider()->getAuthorizationUrl([
            'state' => $state,
            'redirect_uri' => $redirectUri,
            'scope' => $scopes,
            'prompt' => 'select_account',
        ]);

        return new RedirectResponse($this->stripApprovalPrompt($authorizationUrl));
    }

    public function exchangeAuthorizationCode(string $code, string $redirectUri, bool $includeCalendarScopes = false): OAuthExchangedIdentity
    {
        $this->assertConfigured();

        try {
            $client = $this->providerService->getProviderClient(self::PROVIDER_KEY);
            $oauthProvider = $client->getOAuth2Provider();
            $configuredTenant = trim($this->tenantId);
            $isOrganizationsOnly = $configuredTenant === 'organizations';

            // Azure::validateTokenClaims() only switches tenant to the token's `tid` when
            // $oauthProvider->tenant === 'common'. Using 'common' for code exchange when
            // configured as 'organizations' lets issuer validation succeed against the
            // concrete tenant, after which we explicitly reject personal MSA consumer tokens.
            if ($isOrganizationsOnly && $oauthProvider instanceof Azure) {
                $oauthProvider->tenant = 'common';
            }

            $scopes = $includeCalendarScopes ? self::CALENDAR_SCOPES : self::SIGN_IN_SCOPES;
            $accessToken = $oauthProvider->getAccessToken('authorization_code', [
                'code' => $code,
                'redirect_uri' => $redirectUri,
                'scope' => $scopes,
            ]);

            if (!$accessToken instanceof AccessToken) {
                throw OAuthException::callbackFailed('Unexpected Microsoft access token type');
            }

            $resourceOwner = $client->fetchUserFromToken($accessToken);
            $userData = new OAuthUserdata()->fromResourceOwner($resourceOwner);
            $rawData = $userData->toArray();

            if ($isOrganizationsOnly && ($rawData['tid'] ?? null) === self::MSA_CONSUMER_TENANT_ID) {
                throw OAuthException::accessDenied('Personal Microsoft accounts are not allowed for this tenant configuration');
            }

            if ($userData->getEmail() === null) {
                $userData = $this->enrichFromMicrosoftGraph($userData, $accessToken->getToken());
            }

            $isEmailVerified = ($rawData['email_verified'] ?? null) !== false
                && ($rawData['xms_edov'] ?? null) !== false;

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

    private function enrichFromMicrosoftGraph(OAuthUserdata $userData, string $accessToken): OAuthUserdata
    {
        try {
            $response = $this->microsoftGraphClient->request(
                'GET',
                'me?$select=id,displayName,mail,userPrincipalName,otherMails',
                ['auth_bearer' => $accessToken],
            );

            $profile = $response->toArray();
            $email = $this->resolveGraphEmail($profile);
            $displayName = is_string($profile['displayName'] ?? null) ? $profile['displayName'] : null;
            $graphId = is_string($profile['id'] ?? null) ? $profile['id'] : null;

            return $userData->withFallbackProfile($email, $displayName, $graphId);
        } catch (Throwable $exception) {
            $this->logger->warning('Microsoft Graph /me fallback failed during OAuth sign-in', [
                'error' => $exception->getMessage(),
            ]);

            return $userData;
        }
    }

    /**
     * @param array<string, mixed> $profile
     */
    private function resolveGraphEmail(array $profile): ?string
    {
        $candidates = [
            $profile['mail'] ?? null,
        ];

        if (isset($profile['otherMails']) && is_array($profile['otherMails'])) {
            foreach ($profile['otherMails'] as $otherMail) {
                $candidates[] = $otherMail;
            }
        }

        $candidates[] = $profile['userPrincipalName'] ?? null;

        foreach ($candidates as $candidate) {
            if (is_string($candidate) && filter_var(trim($candidate), FILTER_VALIDATE_EMAIL) !== false) {
                return trim($candidate);
            }
        }

        return null;
    }

    private function stripApprovalPrompt(string $url): string
    {
        $parts = parse_url($url);
        if (!is_array($parts) || !isset($parts['query'])) {
            return $url;
        }

        parse_str($parts['query'], $queryParams);
        if (!array_key_exists('approval_prompt', $queryParams)) {
            return $url;
        }

        unset($queryParams['approval_prompt']);

        $scheme = isset($parts['scheme']) ? $parts['scheme'] . '://' : '';
        $host = $parts['host'] ?? '';
        $port = isset($parts['port']) ? ':' . $parts['port'] : '';
        $path = $parts['path'] ?? '';
        $query = http_build_query($queryParams, '', '&', PHP_QUERY_RFC3986);
        $fragment = isset($parts['fragment']) ? '#' . $parts['fragment'] : '';

        return $scheme . $host . $port . $path . ($query !== '' ? '?' . $query : '') . $fragment;
    }

    private function assertConfigured(): void
    {
        if (trim($this->clientId) === '' || trim($this->clientSecret) === '') {
            throw OAuthException::configuration('Microsoft OAuth client credentials are not configured');
        }
    }
}
