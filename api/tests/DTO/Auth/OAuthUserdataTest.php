<?php

namespace App\Tests\DTO\Auth;

use App\DTO\Auth\OAuthUserdata;
use League\OAuth2\Client\Provider\ResourceOwnerInterface;
use PHPUnit\Framework\TestCase;
use TheNetworg\OAuth2\Client\Provider\AzureResourceOwner;
use TheNetworg\OAuth2\Client\Token\AccessToken;

final class OAuthUserdataTest extends TestCase
{
    public function testExtractsEntraV2PreferredUsernameAndComposedName(): void
    {
        $token = $this->createStub(AccessToken::class);
        $owner = new AzureResourceOwner([
            'oid' => 'entra-oid-123',
            'preferred_username' => 'pawel@contoso.onmicrosoft.com',
            'given_name' => 'Pawel',
            'family_name' => 'Kowalski',
        ], $token);

        $userdata = new OAuthUserdata()->fromResourceOwner($owner);

        self::assertSame('entra-oid-123', $userdata->getId());
        self::assertSame('pawel@contoso.onmicrosoft.com', $userdata->getEmail());
        self::assertSame('Pawel Kowalski', $userdata->getName());
    }

    public function testSkipsNonEmailPreferredUsernameAndFallsBackToSubId(): void
    {
        $owner = new class() implements ResourceOwnerInterface {
            public function getId(): ?string
            {
                return null;
            }

            public function toArray(): array
            {
                return [
                    'sub' => 'pairwise-sub-456',
                    'preferred_username' => '+48123456789',
                    'displayName' => 'Phone Account',
                ];
            }
        };

        $userdata = new OAuthUserdata()->fromResourceOwner($owner);

        self::assertSame('pairwise-sub-456', $userdata->getId());
        self::assertNull($userdata->getEmail());
        self::assertSame('Phone Account', $userdata->getName());

        $enriched = $userdata->withFallbackProfile('fallback@example.com', 'Ignored Name', 'ignored-id');

        self::assertNull($userdata->getEmail());
        self::assertSame('fallback@example.com', $enriched->getEmail());
        self::assertSame('Phone Account', $enriched->getName());
        self::assertSame('pairwise-sub-456', $enriched->getId());
    }
}
