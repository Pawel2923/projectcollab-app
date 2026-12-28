<?php

namespace App\State\Auth\VerifyEmail;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProviderInterface;
use App\DTO\Auth\VerifyEmail\VerifyEmailResponse;
use App\Entity\User;
use App\Repository\UserRepository;
use App\Security\EmailVerifierInterface;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use RuntimeException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\RequestStack;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use SymfonyCasts\Bundle\VerifyEmail\Exception\VerifyEmailExceptionInterface;

final readonly class VerifyEmailProvider implements ProviderInterface
{
    public function __construct(
        private RequestStack $requestStack,
        private UserRepository $userRepository,
        private LoggerInterface $logger,
        private EmailVerifierInterface $emailVerifier,
        private EntityManagerInterface $entityManager,
        #[Autowire(service: 'limiter.verify_email_ip')]
        private ?RateLimiterFactoryInterface $verifyEmailIpLimiter = null,
    ) {
    }

    public function provide(Operation $operation, array $uriVariables = [], array $context = []): object|array|null
    {
        $request = $this->requestStack->getCurrentRequest();
        if (!$request) {
            throw new RuntimeException('No current request available');
        }

        if ($this->verifyEmailIpLimiter !== null) {
            $clientIp = $request->getClientIp() ?? 'unknown';
            $limit = $this->verifyEmailIpLimiter->create('verify_email_ip:' . $clientIp)->consume(1);
            if (!$limit->isAccepted()) {
                $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
                throw new TooManyRequestsHttpException($retryAfter, 'Too many email verification attempts. Please try again later.');
            }
        }

        $id = $request->query->get('id');
        $user = $this->userRepository->find($id);
        if (!$id || (!$user instanceof User)) {
            $this->logger->warning('Email verification link invalid or user not found', ['id' => $id]);

            return new VerifyEmailResponse('EMAIL_NOT_VERIFIED', false);
        }

        $this->logger->info('Processing email verification request', [
            'user_id' => $user->getId(),
        ]);

        try {
            $this->emailVerifier->handleConfirmation($request, $user);
        } catch (VerifyEmailExceptionInterface $e) {
            $this->logger->warning('Email verification link invalid or expired', [
                'user_id' => $user->getId(),
                'reason' => $e->getReason(),
            ]);

            return new VerifyEmailResponse('EMAIL_NOT_VERIFIED', false);
        }

        $this->entityManager->flush();

        $this->logger->info('Email verification successful');
        return new VerifyEmailResponse('EMAIL_VERIFIED', true);
    }
}
