<?php

namespace App\State\Auth\ResetPassword;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\DTO\Auth\ResetPassword\ResetPasswordValidation;
use Psr\Log\LoggerInterface;
use RuntimeException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use SymfonyCasts\Bundle\ResetPassword\Exception\ResetPasswordExceptionInterface;
use SymfonyCasts\Bundle\ResetPassword\ResetPasswordHelperInterface;

final readonly class ResetPasswordValidationProvider implements ProviderInterface
{
    public function __construct(
        private RequestStack $requestStack,
        private ResetPasswordHelperInterface $resetPasswordHelper,
        private LoggerInterface $logger,
        #[Autowire(service: 'limiter.reset_password_validate_ip')]
        private ?RateLimiterFactoryInterface $resetPasswordValidateIpLimiter = null,
    ) {
    }

    /**
     * @throws ResetPasswordExceptionInterface
     */
    public function provide(Operation $operation, array $uriVariables = [], array $context = []): object|array|null
    {
        $request = $this->requestStack->getCurrentRequest();
        if (!$request) {
            throw new RuntimeException('No current request available');
        }

        if ($this->resetPasswordValidateIpLimiter !== null) {
            $clientIp = $request->getClientIp() ?? 'unknown';
            $limit = $this->resetPasswordValidateIpLimiter->create('reset_password_validate_ip:' . $clientIp)->consume(1);
            if (!$limit->isAccepted()) {
                $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many password reset validation attempts. Please try again later.');
            }
        }

        // Accept both 'token' and 'reset_token' parameters for compatibility
        $token = $request->query->get('token') ?: $request->query->get('reset_token') ?: '';
        if (empty($token)) {
            $this->logger->error('No reset token provided');
            return new ResetPasswordValidation('NO_TOKEN_PROVIDED', false);
        }

        $this->logger->info('Processing password reset token validation');

        // Validate the token
        $user = $this->resetPasswordHelper->validateTokenAndFetchUser($token);

        $this->logger->info('Password reset token validation successful', [
            'user_id' => method_exists($user, 'getId') ? $user->getId() : null,
        ]);
        return new ResetPasswordValidation('TOKEN_VALID', true, $token);
    }
}
