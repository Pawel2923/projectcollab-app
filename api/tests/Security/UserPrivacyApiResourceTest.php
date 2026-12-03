<?php

namespace App\Tests\Security;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Post;
use App\Entity\OrganizationMember;
use App\Entity\User;
use PHPUnit\Framework\TestCase;
use ReflectionClass;

final class UserPrivacyApiResourceTest extends TestCase
{
    public function testUserEntityDoesNotExposeGlobalGetCollectionOperation(): void
    {
        $reflection = new ReflectionClass(User::class);
        $attributes = $reflection->getAttributes(ApiResource::class);
        $this->assertCount(1, $attributes);

        /** @var ApiResource $resource */
        $resource = $attributes[0]->newInstance();
        $operations = $resource->getOperations() ?? [];

        foreach ($operations as $operation) {
            $this->assertNotInstanceOf(
                GetCollection::class,
                $operation,
                'User entity must not expose GetCollection (/users) to prevent global user enumeration.'
            );

            if ($operation instanceof Get && $operation->getUriTemplate() === null) {
                $this->assertSame(
                    "is_granted('ROLE_ADMIN') or object == user",
                    $operation->getSecurity()
                );
            }
        }
    }

    public function testOrganizationMemberEntityDoesNotExposeDirectPostOperation(): void
    {
        $reflection = new ReflectionClass(OrganizationMember::class);
        $attributes = $reflection->getAttributes(ApiResource::class);
        $this->assertCount(1, $attributes);

        /** @var ApiResource $resource */
        $resource = $attributes[0]->newInstance();
        $operations = $resource->getOperations() ?? [];

        foreach ($operations as $operation) {
            $this->assertNotInstanceOf(
                Post::class,
                $operation,
                'OrganizationMember must not allow direct POST; users join via OrganizationInvitation.'
            );
        }
    }
}
