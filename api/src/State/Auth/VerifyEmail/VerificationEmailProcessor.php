<?php

namespace App\State\Auth\VerifyEmail;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\DTO\Auth\VerifyEmail\VerificationEmailRequest;
use App\Repository\UserRepository;
use App\Security\EmailVerifierInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactory;

final readonly class VerificationEmailProcessor implements ProcessorInterface
{
    public function __construct(
        private UserRepository         $userRepository,
        private EmailVerifierInterface $emailVerifier,
        private LoggerInterface        $logger,
        #[Autowire(service: 'limiter.email_verification')]
        private ?RateLimiterFactory    $emailVerificationLimiter = null,
    )
    {
    }

    /** @param VerificationEmailRequest $data */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): VerificationEmailRequest
    {
        if ($this->emailVerificationLimiter !== null) {
            $hashedEmail = $data->getEmail()
                |> trim(...)
                |> mb_strtolower(...)
                |> (static fn (string $email): string => hash('sha256', $email));
            $key = 'verify_email:' . $hashedEmail;
            $limit = $this->emailVerificationLimiter->create($key)->consume(1);
            if (!$limit->isAccepted()) {
                $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many verification email requests. Please wait before trying again.');
            }
        }

        $user = $this->userRepository->findOneBy(['email' => $data->getEmail()]);

        if ($user && !($user->isVerified())) {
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
