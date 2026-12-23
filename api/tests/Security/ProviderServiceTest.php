<?php

namespace App\Tests\Security;

use App\Security\ProviderService;
use KnpU\OAuth2ClientBundle\Client\ClientRegistry;
use KnpU\OAuth2ClientBundle\Client\OAuth2ClientInterface;
use PHPUnit\Framework\TestCase;
use TheNetworg\OAuth2\Client\Provider\Azure;

final class ProviderServiceTest extends TestCase
{
    public function testNormalizesAzureTenantAndDefaultAlgorithmOnEveryLookup(): void
    {
        $azureProvider = new Azure([
            'clientId' => 'client-id',
            'clientSecret' => 'client-secret',
            'tenant' => 'common',
            'defaultEndPointVersion' => Azure::ENDPOINT_VERSION_2_0,
        ]);
        $azureProvider->tenant = 'some-mutated-tid';
        $azureProvider->defaultAlgorithm = null;

        $client = $this->createStub(OAuth2ClientInterface::class);
        $client->method('getOAuth2Provider')->willReturn($azureProvider);

        $registry = $this->createStub(ClientRegistry::class);
        $registry->method('getClient')->willReturnMap([['microsoft-entra-id', $client]]);

        $service = new ProviderService($registry, null, '2d153ae9-c1de-4814-a1f5-0965c47a2012');
        $resolvedClient = $service->getProviderClient('microsoft-entra-id');

        self::assertSame($client, $resolvedClient);
        self::assertSame('2d153ae9-c1de-4814-a1f5-0965c47a2012', $azureProvider->tenant);
        self::assertSame('RS256', $azureProvider->defaultAlgorithm);
    }

    public function testFallsBackToCommonTenantWhenMicrosoftTenantIdIsEmpty(): void
    {
        $azureProvider = new Azure([
            'clientId' => 'client-id',
            'clientSecret' => 'client-secret',
            'tenant' => 'mutated-tenant',
            'defaultEndPointVersion' => Azure::ENDPOINT_VERSION_2_0,
        ]);

        $client = $this->createStub(OAuth2ClientInterface::class);
        $client->method('getOAuth2Provider')->willReturn($azureProvider);

        $registry = $this->createStub(ClientRegistry::class);
        $registry->method('getClient')->willReturnMap([['microsoft-entra-id', $client]]);

        $service = new ProviderService($registry, null, '   ');
        $service->getProviderClient('microsoft-entra-id');

        self::assertSame('common', $azureProvider->tenant);
        self::assertSame('RS256', $azureProvider->defaultAlgorithm);
    }
}
