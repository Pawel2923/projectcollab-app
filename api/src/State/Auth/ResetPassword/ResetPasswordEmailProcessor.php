<?php

namespace App\State\Auth\ResetPassword;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\DTO\Auth\ResetPassword\ResetPasswordEmailRequest;
use App\Entity\User;
use App\Repository\UserRepository;
use App\Security\ResetPasswordService;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use SymfonyCasts\Bundle\ResetPassword\Exception\ResetPasswordExceptionInterface;
use SymfonyCasts\Bundle\ResetPassword\Exception\TooManyPasswordRequestsException;

final readonly class ResetPasswordEmailProcessor implements ProcessorInterface
{
    public function __construct(
        private UserRepository $userRepository,
        private ResetPasswordService $resetPasswordService,
        private LoggerInterface $logger,
        #[Autowire(service: 'limiter.reset_password')]
        private ?RateLimiterFactoryInterface $resetPasswordLimiter = null,
        private ?RequestStack $requestStack = null,
        #[Autowire(service: 'limiter.reset_password_send_ip')]
        private ?RateLimiterFactoryInterface $resetPasswordSendIpLimiter = null,
    ) {
    }

    /**
     * @param ResetPasswordEmailRequest $data
     *
     * @throws ResetPasswordExceptionInterface
     * @throws TransportExceptionInterface
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): ResetPasswordEmailRequest
    {
        if ($this->resetPasswordSendIpLimiter !== null) {
            $clientIp = $this->requestStack?->getCurrentRequest()?->getClientIp() ?? 'unknown';
            $ipLimit = $this->resetPasswordSendIpLimiter->create('reset_password_send_ip:' . $clientIp)->consume(1);
            if (!$ipLimit->isAccepted()) {
                $retryAfter = max(1, $ipLimit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many password reset requests. Please wait before trying again.');
            }
        }

        $normalizedEmail = $data->getEmail()
            |> trim(...)
            |> mb_strtolower(...);

        if ($this->resetPasswordLimiter !== null) {
            $hashedEmail = hash('sha256', $normalizedEmail);
            $key = 'reset_password:' . $hashedEmail;
            $limit = $this->resetPasswordLimiter->create($key)->consume(1);
            if (!$limit->isAccepted()) {
                $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many password reset requests. Please wait before trying again.');
            }
        }

        $user = $this->userRepository->findOneBy(['email' => $normalizedEmail]);
        if ($user instanceof User) {
            $this->logger->info('[ResetPasswordEmailProcessor]: Processing reset email request', [
                'user_id' => $user->getId(),
            ]);
            try {
                $this->resetPasswordService->sendRequest($user, $data->getLocale());
            } catch (TooManyPasswordRequestsException $e) {
                $this->logger->info('[ResetPasswordEmailProcessor]: Suppressing duplicate reset password request throttle', [
                    'user_id' => $user->getId(),
                    'retry_after' => $e->getRetryAfter(),
                ]);
            }
        }

        $data->setCode('RESET_PASSWORD_EMAIL_SENT');

        return $data;
    }
}
