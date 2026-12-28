<?php

namespace App\Tests\Service\Account;

use App\Entity\User;
use App\Entity\UserOAuth;
use App\Service\Account\UserDataExportService;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;

final class UserDataExportServiceTest extends TestCase
{
    public function testExportReturnsPortableProfileAndExcludesSecrets(): void
    {
        $user = new User();
        $user->setEmail('alice@example.com');
        $user->setUsername('Alice');
        $user->setPassword('secret-hash');
        $user->setIsVerified(true);
        $user->setTermsAcceptedAt(UtcDateTime::now());
        $user->setPrivacyPolicyVersion('2.0');

        $oauth = new UserOAuth();
        $oauth->setProvider('google');
        $oauth->setProviderEmail('alice@gmail.com');
        $oauth->setAccessToken('encrypted-secret-access-token');
        $oauth->setRefreshToken('encrypted-secret-refresh-token');

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('getRepository')->willReturnCallback(function (string $class) use ($oauth) {
            $repo = $this->createStub(EntityRepository::class);
            $repo->method('findBy')->willReturn($class === UserOAuth::class ? [$oauth] : []);

            return $repo;
        });

        $service = new UserDataExportService($em);
        $export = $service->export($user);

        self::assertArrayHasKey('exportedAt', $export);
        self::assertSame('alice@example.com', $export['profile']['email']);
        self::assertSame('Alice', $export['profile']['username']);
        self::assertSame('2.0', $export['profile']['privacyPolicyVersion']);
        self::assertArrayNotHasKey('password', $export['profile']);

        self::assertCount(1, $export['oauthConnections']);
        self::assertSame('google', $export['oauthConnections'][0]['provider']);
        self::assertSame('alice@gmail.com', $export['oauthConnections'][0]['providerEmail']);
        self::assertArrayNotHasKey('accessToken', $export['oauthConnections'][0]);
        self::assertArrayNotHasKey('refreshToken', $export['oauthConnections'][0]);
    }
}
