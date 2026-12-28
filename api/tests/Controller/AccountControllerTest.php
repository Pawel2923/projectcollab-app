<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\AccountController;
use App\Entity\RefreshToken;
use App\Entity\User;
use App\Repository\UserRepository;
use App\Security\EmailVerifierInterface;
use App\Service\Account\UserDataExportService;
use App\Service\Account\UserErasureService;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use Lexik\Bundle\JWTAuthenticationBundle\Security\Http\Authentication\AuthenticationSuccessHandler;
use PHPUnit\Framework\TestCase;
use Psr\Container\ContainerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Security\Core\Authentication\Token\Storage\TokenStorageInterface;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;

final class AccountControllerTest extends TestCase
{
    private function createUser(int $id, string $email, string $username, bool $isVerified = true, bool $hasPassword = true): User
    {
        $user = (new User())
            ->setEmail($email)
            ->setUsername($username)
            ->setRoles(['ROLE_USER'])
            ->setIsVerified($isVerified)
            ->setHasPassword($hasPassword);

        $idProperty = new \ReflectionProperty(User::class, 'id');
        $idProperty->setValue($user, $id);

        return $user;
    }

    private function createControllerContainer(User $user): ContainerInterface
    {
        $token = $this->createStub(TokenInterface::class);
        $token->method('getUser')->willReturn($user);

        $tokenStorage = $this->createStub(TokenStorageInterface::class);
        $tokenStorage->method('getToken')->willReturn($token);

        $container = $this->createStub(ContainerInterface::class);
        $container->method('has')->willReturnCallback(
            static fn (string $id): bool => $id === 'security.token_storage',
        );
        $container->method('get')->willReturnCallback(
            static fn (string $id): mixed => $id === 'security.token_storage' ? $tokenStorage : null,
        );

        return $container;
    }

    public function testUpdateProfileReissuesAuthCookiesAndRevokesOldTokensWhenEmailChanges(): void
    {
        $user = $this->createUser(7, 'old@example.com', 'Alice', true);
        $oldRefreshToken = new RefreshToken();

        $userRepository = $this->createMock(UserRepository::class);
        $userRepository->expects(self::once())
            ->method('findOneBy')
            ->with(['email' => 'new@example.com'])
            ->willReturn(null);

        $refreshTokenRepo = $this->createMock(EntityRepository::class);
        $refreshTokenRepo->expects(self::once())
            ->method('findBy')
            ->with(['username' => 'old@example.com'])
            ->willReturn([$oldRefreshToken]);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())
            ->method('getRepository')
            ->with(RefreshToken::class)
            ->willReturn($refreshTokenRepo);
        $em->expects(self::once())->method('remove')->with($oldRefreshToken);
        $em->expects(self::exactly(2))->method('flush');

        $emailVerifier = $this->createMock(EmailVerifierInterface::class);
        $emailVerifier->expects(self::once())
            ->method('send')
            ->with($user, 'pl');

        $jwtResponse = new Response(null, Response::HTTP_NO_CONTENT);
        $jwtResponse->headers->setCookie(Cookie::create('token', 'fresh-jwt', 0, '/', 'localhost', true, true, false, Cookie::SAMESITE_LAX));
        $jwtResponse->headers->setCookie(Cookie::create('refresh_token', 'fresh-refresh', 0, '/core-api/auth', 'localhost', true, true, false, Cookie::SAMESITE_LAX));
        $jwtResponse->headers->setCookie(Cookie::create('mercureAuthorization', 'fresh-mercure', 0, '/', 'localhost', true, true, false, Cookie::SAMESITE_LAX));

        $request = Request::create(
            '/core-api/users/me',
            'PATCH',
            [],
            ['refresh_token' => 'stale-refresh-cookie'],
            [],
            ['CONTENT_TYPE' => 'application/merge-patch+json'],
            json_encode([
                'username' => 'Alice Updated',
                'email' => 'NEW@example.com',
                'currentPassword' => 'CorrectPassword!123',
                'locale' => 'pl',
            ], \JSON_THROW_ON_ERROR),
        );

        $authSuccessHandler = $this->createMock(AuthenticationSuccessHandler::class);
        $authSuccessHandler->expects(self::once())
            ->method('handleAuthenticationSuccess')
            ->with($user)
            ->willReturnCallback(static function (User $authenticatedUser) use ($request, $jwtResponse): Response {
                self::assertSame('new@example.com', $authenticatedUser->getEmail());
                self::assertFalse($request->cookies->has('refresh_token'));

                return $jwtResponse;
            });

        $passwordHasher = $this->createMock(UserPasswordHasherInterface::class);
        $passwordHasher->expects(self::once())
            ->method('isPasswordValid')
            ->with($user, 'CorrectPassword!123')
            ->willReturn(true);

        $controller = new AccountController(
            new UserDataExportService($em),
            new UserErasureService($em, $passwordHasher),
            $userRepository,
            $em,
            $emailVerifier,
            $authSuccessHandler,
            $this->createStub(LoggerInterface::class),
            'localhost',
            null,
            $passwordHasher,
        );
        $controller->setContainer($this->createControllerContainer($user));

        $response = $controller->updateProfile($request);

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        $payload = json_decode((string) $response->getContent(), true, 512, \JSON_THROW_ON_ERROR);
        self::assertSame('new@example.com', $payload['email']);
        self::assertSame('Alice Updated', $payload['username']);
        self::assertFalse($payload['isVerified']);
        self::assertTrue($payload['emailChanged']);

        $cookiesByName = [];
        foreach ($response->headers->getCookies() as $cookie) {
            $cookiesByName[$cookie->getName()] = $cookie->getValue();
        }
        self::assertSame('fresh-jwt', $cookiesByName['token'] ?? null);
        self::assertSame('fresh-refresh', $cookiesByName['refresh_token'] ?? null);
        self::assertSame('fresh-mercure', $cookiesByName['mercureAuthorization'] ?? null);
    }

    public function testUpdateProfileDoesNotReissueCookiesWhenEmailIsUnchanged(): void
    {
        $user = $this->createUser(7, 'alice@example.com', 'Alice', true);

        $userRepository = $this->createMock(UserRepository::class);
        $userRepository->expects(self::never())->method('findOneBy');

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::never())->method('getRepository');
        $em->expects(self::once())->method('flush');

        $emailVerifier = $this->createMock(EmailVerifierInterface::class);
        $emailVerifier->expects(self::never())->method('send');

        $authSuccessHandler = $this->createMock(AuthenticationSuccessHandler::class);
        $authSuccessHandler->expects(self::never())->method('handleAuthenticationSuccess');

        $controller = new AccountController(
            new UserDataExportService($em),
            new UserErasureService($em, $this->createStub(UserPasswordHasherInterface::class)),
            $userRepository,
            $em,
            $emailVerifier,
            $authSuccessHandler,
            $this->createStub(LoggerInterface::class),
            'localhost',
        );
        $controller->setContainer($this->createControllerContainer($user));

        $request = Request::create(
            '/core-api/users/me',
            'PATCH',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'application/merge-patch+json'],
            json_encode([
                'username' => 'Alice Renamed',
                'email' => 'ALICE@example.com',
            ], \JSON_THROW_ON_ERROR),
        );

        $response = $controller->updateProfile($request);

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        $payload = json_decode((string) $response->getContent(), true, 512, \JSON_THROW_ON_ERROR);
        self::assertSame('alice@example.com', $payload['email']);
        self::assertSame('Alice Renamed', $payload['username']);
        self::assertTrue($payload['isVerified']);
        self::assertFalse($payload['emailChanged']);
        self::assertSame([], $response->headers->getCookies());
    }

    public function testUpdateProfileRejectsDuplicateEmailWithoutMutatingUserOrSession(): void
    {
        $user = $this->createUser(7, 'alice@example.com', 'Alice', true);
        $otherUser = $this->createUser(8, 'taken@example.com', 'Bob', true);

        $userRepository = $this->createMock(UserRepository::class);
        $userRepository->expects(self::once())
            ->method('findOneBy')
            ->with(['email' => 'taken@example.com'])
            ->willReturn($otherUser);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::never())->method('flush');

        $emailVerifier = $this->createMock(EmailVerifierInterface::class);
        $emailVerifier->expects(self::never())->method('send');

        $authSuccessHandler = $this->createMock(AuthenticationSuccessHandler::class);
        $authSuccessHandler->expects(self::never())->method('handleAuthenticationSuccess');

        $controller = new AccountController(
            new UserDataExportService($em),
            new UserErasureService($em, $this->createStub(UserPasswordHasherInterface::class)),
            $userRepository,
            $em,
            $emailVerifier,
            $authSuccessHandler,
            $this->createStub(LoggerInterface::class),
            'localhost',
        );
        $controller->setContainer($this->createControllerContainer($user));

        $request = Request::create(
            '/core-api/users/me',
            'PATCH',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'application/merge-patch+json'],
            json_encode([
                'username' => 'Alice',
                'email' => 'taken@example.com',
            ], \JSON_THROW_ON_ERROR),
        );

        $response = $controller->updateProfile($request);

        self::assertSame(Response::HTTP_UNPROCESSABLE_ENTITY, $response->getStatusCode());
        self::assertSame('alice@example.com', $user->getEmail());
        self::assertTrue($user->isVerified());
        self::assertSame([], $response->headers->getCookies());
    }

    public function testUpdateProfileRejectsEmailChangeWhenCurrentPasswordIsMissingOrInvalid(): void
    {
        $user = $this->createUser(7, 'alice@example.com', 'Alice', true, hasPassword: true);

        $userRepository = $this->createMock(UserRepository::class);
        $userRepository->expects(self::never())->method('findOneBy');

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::never())->method('flush');

        $passwordHasher = $this->createMock(UserPasswordHasherInterface::class);
        $passwordHasher->expects(self::once())
            ->method('isPasswordValid')
            ->with($user, 'WrongPassword')
            ->willReturn(false);

        $controller = new AccountController(
            new UserDataExportService($em),
            new UserErasureService($em, $passwordHasher),
            $userRepository,
            $em,
            $this->createStub(EmailVerifierInterface::class),
            $this->createStub(AuthenticationSuccessHandler::class),
            $this->createStub(LoggerInterface::class),
            'localhost',
            null,
            $passwordHasher,
        );
        $controller->setContainer($this->createControllerContainer($user));

        $request = Request::create(
            '/core-api/users/me',
            'PATCH',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'application/merge-patch+json'],
            json_encode([
                'email' => 'new@example.com',
                'currentPassword' => 'WrongPassword',
            ], \JSON_THROW_ON_ERROR),
        );

        $response = $controller->updateProfile($request);

        self::assertSame(Response::HTTP_UNPROCESSABLE_ENTITY, $response->getStatusCode());
        self::assertSame('alice@example.com', $user->getEmail());
        $payload = json_decode((string) $response->getContent(), true, 512, \JSON_THROW_ON_ERROR);
        self::assertSame('currentPassword', $payload['violations'][0]['propertyPath'] ?? null);
    }

    public function testUpdateProfileAllowsEmailChangeWithoutCurrentPasswordForOAuthOnlyUser(): void
    {
        $user = $this->createUser(7, 'oauth@example.com', 'OAuthUser', true, hasPassword: false);

        $userRepository = $this->createMock(UserRepository::class);
        $userRepository->expects(self::once())
            ->method('findOneBy')
            ->with(['email' => 'new-oauth@example.com'])
            ->willReturn(null);

        $refreshTokenRepo = $this->createStub(EntityRepository::class);
        $refreshTokenRepo->method('findBy')->willReturn([]);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getRepository')->willReturn($refreshTokenRepo);
        $em->expects(self::exactly(2))->method('flush');

        $passwordHasher = $this->createMock(UserPasswordHasherInterface::class);
        $passwordHasher->expects(self::never())->method('isPasswordValid');

        $authSuccessHandler = $this->createStub(AuthenticationSuccessHandler::class);
        $authSuccessHandler->method('handleAuthenticationSuccess')->willReturn(new Response(null, Response::HTTP_NO_CONTENT));

        $controller = new AccountController(
            new UserDataExportService($em),
            new UserErasureService($em, $passwordHasher),
            $userRepository,
            $em,
            $this->createStub(EmailVerifierInterface::class),
            $authSuccessHandler,
            $this->createStub(LoggerInterface::class),
            'localhost',
            null,
            $passwordHasher,
        );
        $controller->setContainer($this->createControllerContainer($user));

        $request = Request::create(
            '/core-api/users/me',
            'PATCH',
            [],
            [],
            [],
            ['CONTENT_TYPE' => 'application/merge-patch+json'],
            json_encode(['email' => 'new-oauth@example.com'], \JSON_THROW_ON_ERROR),
        );

        $response = $controller->updateProfile($request);

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        self::assertSame('new-oauth@example.com', $user->getEmail());
    }

    public function testDeleteAccountRequiresCurrentPasswordForPasswordEnabledUser(): void
    {
        $user = $this->createUser(7, 'alice@example.com', 'Alice', true, hasPassword: true);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::never())->method('wrapInTransaction');

        $passwordHasher = $this->createMock(UserPasswordHasherInterface::class);
        $passwordHasher->expects(self::never())->method('isPasswordValid');

        $controller = new AccountController(
            new UserDataExportService($em),
            new UserErasureService($em, $passwordHasher),
            $this->createStub(UserRepository::class),
            $em,
            $this->createStub(EmailVerifierInterface::class),
            $this->createStub(AuthenticationSuccessHandler::class),
            $this->createStub(LoggerInterface::class),
            'localhost',
            null,
            $passwordHasher,
        );
        $controller->setContainer($this->createControllerContainer($user));

        $request = Request::create('/core-api/users/me', 'DELETE');
        $response = $controller->deleteAccount($request);

        self::assertSame(Response::HTTP_UNPROCESSABLE_ENTITY, $response->getStatusCode());
        $payload = json_decode((string) $response->getContent(), true, 512, \JSON_THROW_ON_ERROR);
        self::assertSame('currentPassword', $payload['violations'][0]['propertyPath'] ?? null);
    }

    public function testDeleteAccountSucceedsWithoutPasswordForOAuthOnlyUser(): void
    {
        $user = $this->createUser(7, 'oauth@example.com', 'OAuthUser', true, hasPassword: false);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('wrapInTransaction');

        $passwordHasher = $this->createMock(UserPasswordHasherInterface::class);
        $passwordHasher->expects(self::never())->method('isPasswordValid');

        $controller = new AccountController(
            new UserDataExportService($em),
            new UserErasureService($em, $passwordHasher),
            $this->createStub(UserRepository::class),
            $em,
            $this->createStub(EmailVerifierInterface::class),
            $this->createStub(AuthenticationSuccessHandler::class),
            $this->createStub(LoggerInterface::class),
            'localhost',
            null,
            $passwordHasher,
        );
        $controller->setContainer($this->createControllerContainer($user));

        $request = Request::create('/core-api/users/me', 'DELETE');
        $response = $controller->deleteAccount($request);

        self::assertSame(Response::HTTP_NO_CONTENT, $response->getStatusCode());
    }
}
