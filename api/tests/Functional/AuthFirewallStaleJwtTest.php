<?php

declare(strict_types=1);

namespace App\Tests\Functional;

use App\Entity\RefreshToken;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Symfony\Bundle\FrameworkBundle\KernelBrowser;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\BrowserKit\Cookie as BrowserKitCookie;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\RequestContext;
use Symfony\Component\Routing\RouterInterface;
use SymfonyCasts\Bundle\VerifyEmail\VerifyEmailHelperInterface;

final class AuthFirewallStaleJwtTest extends WebTestCase
{
    private function createHttpsClient(): KernelBrowser
    {
        return self::createClient([], [
            'HTTPS' => 'on',
            'HTTP_HOST' => 'localhost',
        ]);
    }

    private function createPersistedUser(
        EntityManagerInterface $em,
        UserPasswordHasherInterface $passwordHasher,
        string $email,
        string $plainPassword,
        bool $isVerified = true,
    ): User {
        $user = (new User())
            ->setEmail($email)
            ->setUsername('TestUser')
            ->setRoles(['ROLE_USER'])
            ->setIsVerified($isVerified);
        $user->setPassword($passwordHasher->hashPassword($user, $plainPassword));

        $em->persist($user);
        $em->flush();

        return $user;
    }

    /**
     * @param list<string> $emails
     */
    private function cleanupEntities(EntityManagerInterface $em, ?int $userId, array $emails): void
    {
        $em->clear();

        foreach ($emails as $email) {
            $tokens = $em->getRepository(RefreshToken::class)->findBy(['username' => $email]);
            foreach ($tokens as $token) {
                $em->remove($token);
            }
        }

        if ($userId !== null) {
            $user = $em->find(User::class, $userId);
            if ($user instanceof User) {
                $em->remove($user);
            }
        }

        $em->flush();
    }

    private function mintStaleJwtForDeletedEmail(JWTTokenManagerInterface $jwtManager, string $staleEmail): string
    {
        $ghostUser = (new User())
            ->setEmail($staleEmail)
            ->setRoles(['ROLE_USER']);

        return $jwtManager->create($ghostUser);
    }

    public function testLoginAndVerifyEmailAndLogoutSucceedWithStaleJwtCookieWhileProtectedRouteRejects(): void
    {
        $client = $this->createHttpsClient();
        $container = self::getContainer();

        /** @var EntityManagerInterface $em */
        $em = $container->get(EntityManagerInterface::class);
        /** @var UserPasswordHasherInterface $passwordHasher */
        $passwordHasher = $container->get(UserPasswordHasherInterface::class);
        /** @var JWTTokenManagerInterface $jwtManager */
        $jwtManager = $container->get(JWTTokenManagerInterface::class);
        /** @var VerifyEmailHelperInterface $verifyEmailHelper */
        $verifyEmailHelper = $container->get(VerifyEmailHelperInterface::class);
        /** @var RouterInterface $router */
        $router = $container->get(RouterInterface::class);

        $suffix = bin2hex(random_bytes(6));
        $staleEmail = sprintf('stale-old-%s@example.com', $suffix);
        $newEmail = sprintf('stale-new-%s@example.com', $suffix);
        $plainPassword = 'ValidPassword!123';
        $userId = null;

        try {
            $user = $this->createPersistedUser($em, $passwordHasher, $newEmail, $plainPassword, isVerified: false);
            $userId = $user->getId();
            self::assertNotNull($userId);

            // Mint a valid-signature JWT whose email claim points to the user's old/non-existent email.
            $staleJwt = $this->mintStaleJwtForDeletedEmail($jwtManager, $staleEmail);

            // Create a dead refresh token cookie to ensure password login mints a fresh one instead of reusing it.
            $staleRefreshCookieValue = 'stale-revoked-refresh-' . $suffix;

            // 1. Protected endpoint MUST reject the stale JWT cookie with 401.
            $client->getCookieJar()->set(new BrowserKitCookie('token', $staleJwt, null, '/', 'localhost', true, true));
            $client->request('GET', '/core-api/users/me');
            self::assertSame(Response::HTTP_UNAUTHORIZED, $client->getResponse()->getStatusCode());

            // 2. Email verification endpoint MUST NOT be blocked by the stale JWT cookie.
            $router->setContext(new RequestContext('', 'POST', 'localhost', 'https'));
            $signatureComponents = $verifyEmailHelper->generateSignature(
                '_api_/core-api/verify-email_post',
                (string) $userId,
                $newEmail,
                ['id' => $userId],
            );
            $signedQuery = parse_url($signatureComponents->getSignedUrl(), \PHP_URL_QUERY);
            self::assertIsString($signedQuery);

            $client->getCookieJar()->set(new BrowserKitCookie('token', $staleJwt, null, '/', 'localhost', true, true));
            $client->request('POST', '/core-api/verify-email?' . $signedQuery);
            self::assertSame(Response::HTTP_OK, $client->getResponse()->getStatusCode());

            $verifyPayload = json_decode((string) $client->getResponse()->getContent(), true, 512, \JSON_THROW_ON_ERROR);
            self::assertSame('EMAIL_VERIFIED', $verifyPayload['code'] ?? null);
            self::assertTrue($verifyPayload['isVerified'] ?? false);

            $em->clear();
            $verifiedUser = $em->find(User::class, $userId);
            self::assertInstanceOf(User::class, $verifiedUser);
            self::assertTrue($verifiedUser->isVerified());

            // 3. Password login MUST NOT be blocked by the stale JWT cookie (no 401 "Nieprawidłowe dane."),
            //    and MUST mint fresh token + refresh_token cookies instead of echoing the stale refresh cookie.
            $client->getCookieJar()->set(new BrowserKitCookie('token', $staleJwt, null, '/', 'localhost', true, true));
            $client->getCookieJar()->set(new BrowserKitCookie('refresh_token', $staleRefreshCookieValue, null, '/core-api/auth', 'localhost', true, true));

            $client->request(
                'POST',
                '/core-api/auth/login',
                [],
                [],
                ['CONTENT_TYPE' => 'application/json'],
                json_encode(['email' => $newEmail, 'password' => $plainPassword], \JSON_THROW_ON_ERROR),
            );

            self::assertSame(Response::HTTP_NO_CONTENT, $client->getResponse()->getStatusCode());

            $responseCookies = [];
            foreach ($client->getResponse()->headers->getCookies() as $cookie) {
                $responseCookies[$cookie->getName()] = $cookie->getValue();
            }
            self::assertArrayHasKey('token', $responseCookies);
            self::assertNotSame($staleJwt, $responseCookies['token']);
            self::assertArrayHasKey('refresh_token', $responseCookies);
            self::assertNotSame($staleRefreshCookieValue, $responseCookies['refresh_token']);

            // 4. Logout MUST succeed and clear cookies even when carrying a stale JWT cookie.
            $client->getCookieJar()->set(new BrowserKitCookie('token', $staleJwt, null, '/', 'localhost', true, true));
            $client->request('POST', '/core-api/auth/logout');
            self::assertSame(Response::HTTP_NO_CONTENT, $client->getResponse()->getStatusCode());
        } finally {
            $this->cleanupEntities($em, $userId, [$staleEmail, $newEmail]);
        }
    }

    public function testEmailUpdateReissuesCookiesKeepsSessionActiveAndAllowsVerification(): void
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
        $oldEmail = sprintf('update-old-%s@example.com', $suffix);
        $newEmail = sprintf('update-new-%s@example.com', $suffix);
        $plainPassword = 'ValidPassword!123';
        $userId = null;

        try {
            $user = $this->createPersistedUser($em, $passwordHasher, $oldEmail, $plainPassword, isVerified: true);
            $userId = $user->getId();
            self::assertNotNull($userId);

            // 1. Sign in with the original email.
            $client->request(
                'POST',
                '/core-api/auth/login',
                [],
                [],
                ['CONTENT_TYPE' => 'application/json'],
                json_encode(['email' => $oldEmail, 'password' => $plainPassword], \JSON_THROW_ON_ERROR),
            );
            self::assertSame(Response::HTTP_NO_CONTENT, $client->getResponse()->getStatusCode());

            $oldTokenCookie = $client->getCookieJar()->get('token', '/', 'localhost');
            self::assertNotNull($oldTokenCookie);
            $oldJwt = $oldTokenCookie->getValue();

            // 2. Update email in Account Settings (PATCH /core-api/users/me).
            $client->request(
                'PATCH',
                '/core-api/users/me',
                [],
                [],
                ['CONTENT_TYPE' => 'application/merge-patch+json'],
                json_encode([
                    'username' => 'UpdatedUser',
                    'email' => $newEmail,
                    'currentPassword' => $plainPassword,
                    'locale' => 'pl',
                ], \JSON_THROW_ON_ERROR),
            );
            self::assertSame(Response::HTTP_OK, $client->getResponse()->getStatusCode());

            $updatePayload = json_decode((string) $client->getResponse()->getContent(), true, 512, \JSON_THROW_ON_ERROR);
            self::assertSame($newEmail, $updatePayload['email'] ?? null);
            self::assertFalse($updatePayload['isVerified'] ?? true);
            self::assertTrue($updatePayload['emailChanged'] ?? false);

            // Fresh auth cookies must be issued on the PATCH response.
            $patchCookies = [];
            foreach ($client->getResponse()->headers->getCookies() as $cookie) {
                $patchCookies[$cookie->getName()] = $cookie->getValue();
            }
            self::assertArrayHasKey('token', $patchCookies);
            self::assertNotSame($oldJwt, $patchCookies['token']);
            self::assertArrayHasKey('refresh_token', $patchCookies);

            // Old refresh tokens for oldEmail must be revoked; a new refresh token for newEmail must exist.
            $em->clear();
            self::assertCount(0, $em->getRepository(RefreshToken::class)->findBy(['username' => $oldEmail]));
            self::assertCount(1, $em->getRepository(RefreshToken::class)->findBy(['username' => $newEmail]));

            // 3. Subsequent GET /core-api/users/me succeeds immediately without locking the user out.
            $client->request('GET', '/core-api/users/me');
            self::assertSame(Response::HTTP_OK, $client->getResponse()->getStatusCode());
            $mePayload = json_decode((string) $client->getResponse()->getContent(), true, 512, \JSON_THROW_ON_ERROR);
            self::assertSame($newEmail, $mePayload['email'] ?? null);
            self::assertSame('UpdatedUser', $mePayload['username'] ?? null);

            $em->clear();
            $unverifiedUser = $em->find(User::class, $userId);
            self::assertInstanceOf(User::class, $unverifiedUser);
            self::assertFalse($unverifiedUser->isVerified());

            // 4. Refreshing tokens with the new refresh_token cookie works cleanly.
            $client->request('POST', '/core-api/auth/refresh');
            self::assertSame(Response::HTTP_NO_CONTENT, $client->getResponse()->getStatusCode());

            // 5. Clicking the signed email verification link succeeds and marks user verified.
            $router->setContext(new RequestContext('', 'POST', 'localhost', 'https'));
            $signatureComponents = $verifyEmailHelper->generateSignature(
                '_api_/core-api/verify-email_post',
                (string) $userId,
                $newEmail,
                ['id' => $userId],
            );
            $signedQuery = parse_url($signatureComponents->getSignedUrl(), \PHP_URL_QUERY);
            self::assertIsString($signedQuery);

            $client->request('POST', '/core-api/verify-email?' . $signedQuery);
            self::assertSame(Response::HTTP_OK, $client->getResponse()->getStatusCode());
            $verifyPayload = json_decode((string) $client->getResponse()->getContent(), true, 512, \JSON_THROW_ON_ERROR);
            self::assertSame('EMAIL_VERIFIED', $verifyPayload['code'] ?? null);
            self::assertTrue($verifyPayload['isVerified'] ?? false);

            $em->clear();
            $verifiedUser = $em->find(User::class, $userId);
            self::assertInstanceOf(User::class, $verifiedUser);
            self::assertTrue($verifiedUser->isVerified());
        } finally {
            $this->cleanupEntities($em, $userId, [$oldEmail, $newEmail]);
        }
    }
}
