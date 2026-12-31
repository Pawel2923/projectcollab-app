<?php

declare(strict_types=1);

namespace App\Tests\Functional;

use App\Entity\RefreshToken;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\RequestContext;
use Symfony\Component\Routing\RouterInterface;
use SymfonyCasts\Bundle\VerifyEmail\VerifyEmailHelperInterface;

final class UnverifiedUserAccessTest extends WebTestCase
{
    private function createHttpsClient(): KernelBrowser
    {
        return self::createClient([], [
            'HTTPS' => 'on',
            'HTTP_HOST' => 'localhost',
        ]);
    }

    public function testUnverifiedUserIsBlockedFromAppResourcesUntilEmailIsVerified(): void
    {
        $client = $this->createHttpsClient();
        $container = self::getContainer();

        /** @var EntityManagerInterface $em */
        $em = $container->get(EntityManagerInterface::class);
        /** @var UserPasswordHasherInterface $passwordHasher */
        $passwordHasher = $container->get(UserPasswordHasherInterface::class);
        /** @var VerifyEmailHelperInterface $verifyEmailHelper */
        $verifyEmailHelper = $container->get(VerifyEmailHelperInterface::class);
        /** @var RouterInterface $router */
        $router = $container->get(RouterInterface::class);

        $suffix = bin2hex(random_bytes(6));
        $email = sprintf('unverified-%s@example.com', $suffix);
        $plainPassword = 'ValidPassword!123';
        $userId = null;

        try {
            $user = new User()
                ->setEmail($email)
                ->setUsername('PendingUser')
                ->setRoles(['ROLE_USER'])
                ->setIsVerified(false);
            $user->setPassword($passwordHasher->hashPassword($user, $plainPassword));
            $em->persist($user);
            $em->flush();
            $userId = $user->getId();
            self::assertNotNull($userId);

            // 1. Login succeeds so SPA can read user identity, but no active Mercure JWT is issued.
            $client->request(
                'POST',
                '/core-api/auth/login',
                [],
                [],
                ['CONTENT_TYPE' => 'application/json'],
                json_encode(['email' => $email, 'password' => $plainPassword], \JSON_THROW_ON_ERROR),
            );
            self::assertSame(Response::HTTP_NO_CONTENT, $client->getResponse()->getStatusCode());

            foreach ($client->getResponse()->headers->getCookies() as $cookie) {
                if (str_contains($cookie->getName(), 'mercure')) {
                    self::assertSame('', (string) $cookie->getValue());
                    self::assertSame(1, $cookie->getExpiresTime());
                }
            }

            // 2. GET /core-api/users/me is allowed so the SPA knows isVerified === false.
            $client->request('GET', '/core-api/users/me');
            self::assertSame(Response::HTTP_OK, $client->getResponse()->getStatusCode());
            $mePayload = json_decode((string) $client->getResponse()->getContent(), true, 512, \JSON_THROW_ON_ERROR);
            self::assertFalse($mePayload['isVerified'] ?? true);

            // 3. Protected app endpoints MUST be rejected with 403 EMAIL_NOT_VERIFIED.
            $client->request('GET', '/core-api/organizations');
            self::assertSame(Response::HTTP_FORBIDDEN, $client->getResponse()->getStatusCode());
            $orgError = json_decode((string) $client->getResponse()->getContent(), true, 512, \JSON_THROW_ON_ERROR);
            self::assertSame('EMAIL_NOT_VERIFIED', $orgError['code'] ?? null);

            $client->request('GET', '/core-api/users/me/export');
            self::assertSame(Response::HTTP_FORBIDDEN, $client->getResponse()->getStatusCode());
            $exportError = json_decode((string) $client->getResponse()->getContent(), true, 512, \JSON_THROW_ON_ERROR);
            self::assertSame('EMAIL_NOT_VERIFIED', $exportError['code'] ?? null);

            $client->request(
                'PATCH',
                '/core-api/users/me',
                [],
                [],
                ['CONTENT_TYPE' => 'application/merge-patch+json'],
                json_encode(['username' => 'ShouldFail'], \JSON_THROW_ON_ERROR),
            );
            self::assertSame(Response::HTTP_FORBIDDEN, $client->getResponse()->getStatusCode());

            // 4. Verifying email unlocks both Mercure cookie issuance on refresh and app endpoints.
            $router->setContext(new RequestContext('', 'POST', 'localhost', 'https'));
            $signatureComponents = $verifyEmailHelper->generateSignature(
                '_api_/core-api/verify-email_post',
                (string) $userId,
                $email,
                ['id' => $userId],
            );
            $signedQuery = parse_url($signatureComponents->getSignedUrl(), \PHP_URL_QUERY);
            self::assertIsString($signedQuery);

            $client->request('POST', '/core-api/verify-email?'.$signedQuery);
            self::assertSame(Response::HTTP_OK, $client->getResponse()->getStatusCode());

            $client->request('POST', '/core-api/auth/refresh');
            self::assertSame(Response::HTTP_NO_CONTENT, $client->getResponse()->getStatusCode());

            $issuedMercureJwt = false;
            foreach ($client->getResponse()->headers->getCookies() as $cookie) {
                if (str_contains($cookie->getName(), 'mercure') && $cookie->getValue() !== '' && $cookie->getValue() !== null) {
                    $issuedMercureJwt = true;
                }
            }
            self::assertTrue($issuedMercureJwt, 'Verified user should receive a fresh Mercure cookie on token refresh.');

            $client->request('GET', '/core-api/organizations');
            self::assertSame(Response::HTTP_OK, $client->getResponse()->getStatusCode());
        } finally {
            $em->clear();
            foreach ($em->getRepository(RefreshToken::class)->findBy(['username' => $email]) as $token) {
                $em->remove($token);
            }
            if ($userId !== null) {
                $existingUser = $em->find(User::class, $userId);
                if ($existingUser instanceof User) {
                    $em->remove($existingUser);
                }
            }
            $em->flush();
        }
    }
}
