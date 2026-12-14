<?php

namespace App\Security;

use App\Exception\OAuthException;
use KnpU\OAuth2ClientBundle\Client\ClientRegistry;
use KnpU\OAuth2ClientBundle\Client\OAuth2ClientInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use TheNetworg\OAuth2\Client\Provider\Azure;
use Throwable;

readonly class ProviderService
{
    public function __construct(
        private ClientRegistry $clientRegistry,
        private ?LoggerInterface $logger = null,
        #[Autowire(env: 'MICROSOFT_TENANT_ID')]
        private string $microsoftTenantId = '',
    ) {
    }

    /**
     * @throws OAuthException
     */
    public function getProviderClient(string $provider): OAuth2ClientInterface
    {
        try {
            $client = $this->clientRegistry->getClient($provider);
        } catch (Throwable $th) {
            $this->logger?->warning('OAuth client lookup failed', [
                'provider' => $provider,
                'error' => $th->getMessage(),
            ]);
            throw OAuthException::configuration("Provider $provider not supported", $th);
        }

        $oauthProvider = $client->getOAuth2Provider();
        if ($oauthProvider instanceof Azure) {
            $configuredTenant = trim($this->microsoftTenantId);
            $oauthProvider->tenant = $configuredTenant !== '' ? $configuredTenant : 'common';
            $oauthProvider->defaultAlgorithm = 'RS256';
        }

        return $client;
    }
}
