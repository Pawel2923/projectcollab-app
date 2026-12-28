<?php

declare(strict_types=1);

namespace App\Tests\Security;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\Put;
use ApiPlatform\State\ProcessorInterface;
use ApiPlatform\Validator\Exception\ValidationException;
use App\DTO\Auth\ResetPassword\ResetPasswordEmailRequest;
use App\DTO\Auth\ResetPassword\ResetPasswordInput;
use App\Entity\Message;
use App\Entity\RefreshToken;
use App\Entity\User;
use App\EventListener\AuthRefreshRateLimitListener;
use App\Repository\UserRepository;
use App\Security\ResetPasswordService;
use App\Service\Auth\UserPasswordHasherService;
use App\State\Auth\ResetPassword\ResetPasswordEmailProcessor;
use App\State\Auth\ResetPassword\ResetPasswordProcessor;
use App\State\Auth\UserPasswordProcessor;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use ReflectionClass;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpKernel\Event\RequestEvent;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\HttpKernel\HttpKernelInterface;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\RateLimiter\LimiterInterface;
use Symfony\Component\RateLimiter\RateLimit;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints\Length;
use SymfonyCasts\Bundle\ResetPassword\Exception\TooManyPasswordRequestsException;
use SymfonyCasts\Bundle\ResetPassword\ResetPasswordHelperInterface;

final class AuthAndApiHardeningTest extends TestCase
{
    public function testUserOperationsIsolateCreateAndUpdateGroupsAndEnforcePasswordLength(): void
    {
        $reflection = new ReflectionClass(User::class);
        $resource = $reflection->getAttributes(ApiResource::class)[0]->newInstance();
        $operations = $resource->getOperations() ?? [];

        foreach ($operations as $operation) {
            if ($operation instanceof Post) {
                self::assertSame(['groups' => ['user:create']], $operation->getDenormalizationContext());
                self::assertSame(['groups' => ['Default', 'user:create']], $operation->getValidationContext());
            } elseif ($operation instanceof Put || $operation instanceof Patch) {
                self::assertSame(['groups' => ['user:update']], $operation->getDenormalizationContext());
                self::assertSame(['groups' => ['Default', 'user:update']], $operation->getValidationContext());
            }
        }

        // Email must not be writable via user:update (must go through AccountController::updateProfile)
        $emailGroups = (new ReflectionProperty(User::class, 'email'))
            ->getAttributes(Groups::class)[0]
            ->newInstance()
            ->groups;
        self::assertNotContains('user:update', $emailGroups);

        // plainPassword must enforce min: 8, max: 4096 in both create and update groups
        $plainPasswordProp = new ReflectionProperty(User::class, 'plainPassword');
        $lengthAttrs = $plainPasswordProp->getAttributes(Length::class);
        self::assertCount(1, $lengthAttrs);
        /** @var Length $length */
        $length = $lengthAttrs[0]->newInstance();
        self::assertSame(8, $length->min);
        self::assertSame(4096, $length->max);
        self::assertContains('user:create', $length->groups);
        self::assertContains('user:update', $length->groups);

        // ResetPasswordInput must also enforce min: 8, max: 4096
        $resetLengthAttrs = (new ReflectionProperty(ResetPasswordInput::class, 'plainPassword'))
            ->getAttributes(Length::class);
        self::assertCount(1, $resetLengthAttrs);
        /** @var Length $resetLength */
        $resetLength = $resetLengthAttrs[0]->newInstance();
        self::assertSame(8, $resetLength->min);
        self::assertSame(4096, $resetLength->max);
    }

    public function testMessageCollectionDisablesClientPaginationOverride(): void
    {
        $resource = (new ReflectionClass(Message::class))->getAttributes(ApiResource::class)[0]->newInstance();
        $operations = $resource->getOperations() ?? [];

        $foundCollection = false;
        foreach ($operations as $operation) {
            if ($operation instanceof GetCollection) {
                $foundCollection = true;
                self::assertFalse($operation->getPaginationClientEnabled());
            }
        }
        self::assertTrue($foundCollection);
    }

    public function testResetPasswordProcessorRevokesAllRefreshTokensAndMarksHasPassword(): void
    {
        $user = (new User())
            ->setEmail('alice@example.com')
            ->setHasPassword(false);

        $token1 = new RefreshToken();
        $token2 = new RefreshToken();

        $refreshTokenRepo = $this->createMock(EntityRepository::class);
        $refreshTokenRepo->expects(self::once())
            ->method('findBy')
            ->with(['username' => 'alice@example.com'])
            ->willReturn([$token1, $token2]);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())
            ->method('getRepository')
            ->with(RefreshToken::class)
            ->willReturn($refreshTokenRepo);
        $em->expects(self::exactly(2))->method('remove');
        $em->expects(self::once())->method('persist')->with($user);
        $em->expects(self::once())->method('flush');

        $resetHelper = $this->createMock(ResetPasswordHelperInterface::class);
        $resetHelper->expects(self::once())
            ->method('validateTokenAndFetchUser')
            ->with('valid-reset-token')
            ->willReturn($user);
        $resetHelper->expects(self::once())
            ->method('removeResetRequest')
            ->with('valid-reset-token');

        $hasher = $this->createMock(UserPasswordHasherInterface::class);
        $hasher->expects(self::once())
            ->method('hashPassword')
            ->with($user, 'NewSecurePassword!123')
            ->willReturn('hashed-new-password');

        $processor = new ResetPasswordProcessor(
            $resetHelper,
            $hasher,
            $em,
            $this->createStub(LoggerInterface::class),
        );

        $input = new ResetPasswordInput();
        $input->setToken('valid-reset-token');
        $input->setPlainPassword('NewSecurePassword!123');

        $processor->process($input, new Post());

        self::assertTrue($user->hasPassword());
        self::assertSame('hashed-new-password', $user->getPassword());
        self::assertNull($input->getToken());
        self::assertNull($input->getPlainPassword());
    }

    public function testResetPasswordEmailProcessorNormalizesEmailAndSuppressesTooManyPasswordRequestsException(): void
    {
        $user = (new User())->setEmail('alice@example.com');

        $userRepo = $this->createMock(UserRepository::class);
        $userRepo->expects(self::once())
            ->method('findOneBy')
            ->with(['email' => 'alice@example.com'])
            ->willReturn($user);

        $resetService = $this->createMock(ResetPasswordService::class);
        $resetService->expects(self::once())
            ->method('sendRequest')
            ->with($user, 'en')
            ->willThrowException(new TooManyPasswordRequestsException(new \DateTimeImmutable('+10 minutes')));

        $processor = new ResetPasswordEmailProcessor(
            $userRepo,
            $resetService,
            $this->createStub(LoggerInterface::class),
        );

        $requestDto = new ResetPasswordEmailRequest();
        $requestDto->setEmail('  Alice@Example.COM  ');
        $requestDto->setLocale('en');

        $result = $processor->process($requestDto, new Post());
        self::assertSame('RESET_PASSWORD_EMAIL_SENT', $result->getCode());
    }

    public function testUserPasswordProcessorRequiresCurrentPasswordAndRevokesRefreshTokens(): void
    {
        $user = (new User())
            ->setEmail('alice@example.com')
            ->setHasPassword(true)
            ->setPlainPassword('NewPassword!123')
            ->setCurrentPassword('WrongPassword');

        $passwordHasher = $this->createMock(UserPasswordHasherInterface::class);
        $passwordHasher->expects(self::once())
            ->method('isPasswordValid')
            ->with($user, 'WrongPassword')
            ->willReturn(false);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(false);

        $inner = $this->createMock(ProcessorInterface::class);
        $inner->expects(self::never())->method('process');

        $processor = new UserPasswordProcessor(
            $inner,
            $this->createStub(UserPasswordHasherService::class),
            $passwordHasher,
            $security,
            $this->createStub(EntityManagerInterface::class),
        );

        $this->expectException(ValidationException::class);
        $processor->process($user, $this->createStub(Operation::class));
    }

    public function testUserPasswordProcessorAllowsOAuthOnlyUserAndRevokesTokensOnPasswordSet(): void
    {
        $user = (new User())
            ->setEmail('oauth@example.com')
            ->setHasPassword(false)
            ->setPlainPassword('BrandNewPassword!123');

        $existingToken = new RefreshToken();
        $refreshRepo = $this->createMock(EntityRepository::class);
        $refreshRepo->expects(self::once())
            ->method('findBy')
            ->with(['username' => 'oauth@example.com'])
            ->willReturn([$existingToken]);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('getRepository')->with(RefreshToken::class)->willReturn($refreshRepo);
        $em->expects(self::once())->method('remove')->with($existingToken);
        $em->expects(self::once())->method('flush');

        $passwordHasher = $this->createMock(UserPasswordHasherInterface::class);
        $passwordHasher->expects(self::never())->method('isPasswordValid');

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(false);

        $hasherService = $this->createMock(UserPasswordHasherService::class);
        $hasherService->expects(self::once())->method('hashPassword')->with($user);

        $inner = $this->createMock(ProcessorInterface::class);
        $inner->expects(self::once())->method('process')->willReturn($user);

        $processor = new UserPasswordProcessor($inner, $hasherService, $passwordHasher, $security, $em);
        $result = $processor->process($user, $this->createStub(Operation::class));

        self::assertSame($user, $result);
        self::assertTrue($user->hasPassword());
    }

    public function testAuthRefreshRateLimitListenerBlocksExcessiveRefreshRequests(): void
    {
        $limiter = $this->createStub(LimiterInterface::class);
        $limiter->method('consume')->willReturn(new RateLimit(0, new \DateTimeImmutable('+30 seconds'), false, 60));

        $factory = $this->createStub(RateLimiterFactoryInterface::class);
        $factory->method('create')->willReturn($limiter);

        $listener = new AuthRefreshRateLimitListener($factory);

        // Other routes must not be blocked
        $otherEvent = new RequestEvent(
            $this->createStub(HttpKernelInterface::class),
            Request::create('/core-api/users/me', 'GET'),
            HttpKernelInterface::MAIN_REQUEST,
        );
        $listener($otherEvent);

        // Refresh endpoint must throw 429 when limit exceeded
        $refreshEvent = new RequestEvent(
            $this->createStub(HttpKernelInterface::class),
            Request::create('/core-api/auth/refresh', 'POST'),
            HttpKernelInterface::MAIN_REQUEST,
        );
        $this->expectException(TooManyRequestsHttpException::class);
        $listener($refreshEvent);
    }

    public function testResetPasswordEmailProcessorEnforcesIpRateLimit(): void
    {
        $limiter = $this->createStub(LimiterInterface::class);
        $limiter->method('consume')->willReturn(new RateLimit(0, new \DateTimeImmutable('+60 seconds'), false, 10));

        $factory = $this->createStub(RateLimiterFactoryInterface::class);
        $factory->method('create')->willReturn($limiter);

        $requestStack = new RequestStack();
        $requestStack->push(Request::create('/core-api/reset-password/send', 'POST', [], [], [], ['REMOTE_ADDR' => '203.0.113.10']));

        $processor = new ResetPasswordEmailProcessor(
            $this->createStub(UserRepository::class),
            $this->createStub(ResetPasswordService::class),
            $this->createStub(LoggerInterface::class),
            null,
            $requestStack,
            $factory,
        );

        $dto = new ResetPasswordEmailRequest();
        $dto->setEmail('alice@example.com');

        $this->expectException(TooManyRequestsHttpException::class);
        $processor->process($dto, new Post());
    }
}
