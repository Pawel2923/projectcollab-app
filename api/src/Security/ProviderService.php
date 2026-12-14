<?php

namespace App\Security;

use App\Exception\OAuthException;
use KnpU\OAuth2ClientBundle\Client\ClientRegistry;
use KnpU\OAuth2ClientBundle\Client\OAuth2ClientInterface;
use Psr\Log\LoggerInterface;
use Throwable;

readonly class ProviderService
{
    public function __construct(
        private ClientRegistry $clientRegistry,
        private ?LoggerInterface $logger = null,
    ) {
    }

    /**
     * @throws OAuthException
     */
    public function getProviderClient(string $provider): OAuth2ClientInterface
    {
        try {
            return $this->clientRegistry->getClient($provider);
        } catch (Throwable $th) {
            $this->logger?->warning('OAuth client lookup failed', [
                'provider' => $provider,
                'error' => $th->getMessage(),
            ]);
            throw OAuthException::configuration("Provider $provider not supported", $th);
        }
    }
}
