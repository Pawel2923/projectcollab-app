<?php

namespace App\State\Auth;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\User;
use App\Exception\IncorrectProcessorDataException;
use App\Service\Auth\UserPasswordHasherService;
use App\Util\UtcDateTime;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

readonly class UserCreateProcessor implements ProcessorInterface
{
    public const string CURRENT_PRIVACY_POLICY_VERSION = '2.0';

    public function __construct(
        private ProcessorInterface $processor,
        private UserPasswordHasherService $userPasswordHasherService,
        private ?RequestStack $requestStack = null,
        #[Autowire(service: 'limiter.user_registration_ip')]
        private ?RateLimiterFactoryInterface $registrationIpLimiter = null,
    ) {
    }

    /** @var User|object $data */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): User
    {
        if (!($data instanceof User)) {
            throw new IncorrectProcessorDataException();
        }

        if ($this->registrationIpLimiter !== null) {
            $clientIp = $this->requestStack?->getCurrentRequest()?->getClientIp() ?? 'unknown';
            $limit = $this->registrationIpLimiter->create('user_registration_ip:' . $clientIp)->consume(1);
            if (!$limit->isAccepted()) {
                $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many registration attempts. Please try again later.');
            }
        }

        if ($data->getEmail() !== null) {
            $data->setEmail(mb_strtolower(trim($data->getEmail())));
        }

        if (empty(trim((string) $data->getUsername()))) {
            $data->setUsername($this->createUsernameFromEmail((string) $data->getEmail()));
        }

        if ($data->getTermsAcceptedAt() === null) {
            $data->setTermsAcceptedAt(UtcDateTime::now());
        }
        if ($data->getPrivacyPolicyVersion() === null) {
            $data->setPrivacyPolicyVersion(self::CURRENT_PRIVACY_POLICY_VERSION);
        }

        $data->setHasPassword(true);

        // Process user password
        $this->userPasswordHasherService->hashPassword($data);

        return $this->processor->process($data, $operation, $uriVariables, $context);
    }

    private function createUsernameFromEmail(string $email): string
    {
        return explode('@', $email)[0];
    }
}
