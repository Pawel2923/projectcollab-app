<?php

namespace App\Service\Calendar;

use Google\Client;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Creates a fresh, isolated Google\Client instance per calendar operation so
 * access tokens and defer state are never shared across users or requests.
 */
class GoogleClientFactory
{
    public function __construct(
        #[Autowire(env: 'GOOGLE_API_KEY')]
        private readonly string $apiKey = '',
        #[Autowire(env: 'GOOGLE_CLIENT_ID')]
        private readonly string $clientId = '',
        #[Autowire(env: 'GOOGLE_CLIENT_SECRET')]
        private readonly string $clientSecret = '',
    ) {
    }

    public function createForAccessToken(string $accessToken): Client
    {
        $client = new Client();
        if (trim($this->apiKey) !== '') {
            $client->setDeveloperKey($this->apiKey);
        }
        if (trim($this->clientId) !== '') {
            $client->setClientId($this->clientId);
        }
        if (trim($this->clientSecret) !== '') {
            $client->setClientSecret($this->clientSecret);
        }
        $client->setAccessType('offline');
        $client->setAccessToken($accessToken);

        return $client;
    }
}
