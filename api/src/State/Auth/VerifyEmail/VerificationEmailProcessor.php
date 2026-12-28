<?php

namespace App\State\Auth\VerifyEmail;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\DTO\Auth\VerifyEmail\VerificationEmailRequest;
use App\Repository\UserRepository;
use App\Security\EmailVerifierInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

final readonly class VerificationEmailProcessor implements ProcessorInterface
{
    public function __construct(
        private UserRepository $userRepository,
        private EmailVerifierInterface $emailVerifier,
        private LoggerInterface $logger,
        #[Autowire(service: 'limiter.email_verification')]
        private ?RateLimiterFactoryInterface $emailVerificationLimiter = null,
        private ?RequestStack $requestStack = null,
        #[Autowire(service: 'limiter.verify_email_send_ip')]
        private ?RateLimiterFactoryInterface $verifyEmailSendIpLimiter = null,
    ) {
    }

    /** @param VerificationEmailRequest $data */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): VerificationEmailRequest
    {
        if ($this->verifyEmailSendIpLimiter !== null) {
            $clientIp = $this->requestStack?->getCurrentRequest()?->getClientIp() ?? 'unknown';
            $ipLimit = $this->verifyEmailSendIpLimiter->create('verify_email_send_ip:' . $clientIp)->consume(1);
            if (!$ipLimit->isAccepted()) {
                $retryAfter = max(1, $ipLimit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many verification email requests. Please wait before trying again.');
            }
        }

        $normalizedEmail = $data->getEmail()
            |> trim(...)
            |> mb_strtolower(...);

        if ($this->emailVerificationLimiter !== null) {
            $hashedEmail = hash('sha256', $normalizedEmail);
            $key = 'verify_email:' . $hashedEmail;
            $limit = $this->emailVerificationLimiter->create($key)->consume(1);
            if (!$limit->isAccepted()) {
                $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many verification email requests. Please wait before trying again.');
            }
        }

        $user = $this->userRepository->findOneBy(['email' => $normalizedEmail]);

        if ($user && !$user->isVerified()) {
            $this->logger->info('Processing email verification request', [
                'user_id' => $user->getId(),
            ]);
            $this->emailVerifier->send($user, $data->getLocale());
        }

        // Always return a generic response to avoid user enumeration
        $data->setCode('VERIFY_EMAIL_SENT');

        return $data;
    }
}
