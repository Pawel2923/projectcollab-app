<?php

namespace App\State\Auth\ResetPassword;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\DTO\Auth\ResetPassword\ResetPasswordInput;
use App\Entity\RefreshToken;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use SymfonyCasts\Bundle\ResetPassword\Exception\ResetPasswordExceptionInterface;
use SymfonyCasts\Bundle\ResetPassword\ResetPasswordHelperInterface;

final readonly class ResetPasswordProcessor implements ProcessorInterface
{
    public function __construct(
        private ResetPasswordHelperInterface $resetPasswordHelper,
        private UserPasswordHasherInterface $passwordHasher,
        private EntityManagerInterface $entityManager,
        private LoggerInterface $logger,
        private ?RequestStack $requestStack = null,
        #[Autowire(service: 'limiter.reset_password_reset_ip')]
        private ?RateLimiterFactoryInterface $resetPasswordResetIpLimiter = null,
    ) {
    }

    /** @param ResetPasswordInput $data
     * @throws ResetPasswordExceptionInterface
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): void
    {
        if ($this->resetPasswordResetIpLimiter !== null) {
            $clientIp = $this->requestStack?->getCurrentRequest()?->getClientIp() ?? 'unknown';
            $limit = $this->resetPasswordResetIpLimiter->create('reset_password_reset_ip:' . $clientIp)->consume(1);
            if (!$limit->isAccepted()) {
                $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many password reset attempts. Please try again later.');
            }
        }

        /** @var User $user */
        $user = $this->resetPasswordHelper->validateTokenAndFetchUser($data->getToken());
        $user->setPassword($this->passwordHasher->hashPassword($user, $data->getPlainPassword()));
        $user->setHasPassword(true);
        $user->setPlainPassword(null);

        $email = $user->getEmail();
        if (is_string($email) && $email !== '') {
            $refreshTokens = $this->entityManager
                ->getRepository(RefreshToken::class)
                ->findBy(['username' => $email]);
            foreach ($refreshTokens as $token) {
                $this->entityManager->remove($token);
            }
        }

        $this->resetPasswordHelper->removeResetRequest($data->getToken());
        $this->entityManager->persist($user);
        $this->entityManager->flush();

        $this->logger->info('Password reset successful', [
            'user_id' => $user->getId(),
        ]);
        // Clear sensitive data
        $data->setToken(null);
        $data->setPlainPassword(null);
    }
}
