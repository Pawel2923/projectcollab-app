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
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\Mailer\Exception\TransportExceptionInterface;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use SymfonyCasts\Bundle\ResetPassword\Exception\ResetPasswordExceptionInterface;

final readonly class ResetPasswordEmailProcessor implements ProcessorInterface
{
    public function __construct(
        private UserRepository       $userRepository,
        private ResetPasswordService $resetPasswordService,
        private LoggerInterface      $logger,
        #[Autowire(service: 'limiter.reset_password')]
        private ?RateLimiterFactory  $resetPasswordLimiter = null,
    )
    {
    }

    /**
     * @param ResetPasswordEmailRequest $data
     * @param Operation $operation
     * @param array $uriVariables
     * @param array $context
     * @return ResetPasswordEmailRequest
     * @throws ResetPasswordExceptionInterface
     * @throws TransportExceptionInterface
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): ResetPasswordEmailRequest
    {
        if ($this->resetPasswordLimiter !== null) {
            $hashedEmail = $data->getEmail()
                |> trim(...)
                |> mb_strtolower(...)
                |> (static fn (string $email): string => hash('sha256', $email));
            $key = 'reset_password:' . $hashedEmail;
            $limit = $this->resetPasswordLimiter->create($key)->consume(1);
            if (!$limit->isAccepted()) {
                $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many password reset requests. Please wait before trying again.');
            }
        }

        $user = $this->userRepository->findOneBy(['email' => $data->getEmail()]);
        if ($user instanceof User) {
            $this->logger->info('[ResetPasswordEmailProcessor]: Processing reset email request', [
                'user_id' => $user->getId(),
            ]);
            $this->resetPasswordService->sendRequest($user, $data->getLocale());
        }

        $data->setCode('RESET_PASSWORD_EMAIL_SENT');
        return $data;
    }
}
