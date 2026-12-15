<?php

namespace App\State;

use ApiPlatform\Metadata\Exception\AccessDeniedException;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\DTO\CalendarSyncRequest;
use App\Entity\User;
use App\Exception\CalendarReauthRequiredException;
use App\Exception\IncorrectProcessorDataException;
use App\Repository\IssueRepository;
use App\Security\Voter\IssueVoter;
use App\Service\Calendar\CalendarSyncOrchestrator;
use App\Util\UtcDateTime;
use InvalidArgumentException;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactory;

/**
 * Legacy POST /calendar/sync processor preserved for /frontend compatibility,
 * hardened with strict per-issue authorization, rate limiting, and delegation
 * to CalendarSyncOrchestrator.
 */
readonly class CalendarSyncProcessor implements ProcessorInterface
{
    public function __construct(
        private Security $security,
        private IssueRepository $issueRepository,
        private CalendarSyncOrchestrator $orchestrator,
        #[Autowire(service: 'limiter.calendar_manual_sync')]
        private RateLimiterFactory $calendarManualSyncLimiter,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): CalendarSyncRequest
    {
        if (!$data instanceof CalendarSyncRequest) {
            throw new IncorrectProcessorDataException();
        }

        /** @var ?User $user */
        $user = $this->security->getUser();
        if (!$user instanceof User || $user->getId() === null) {
            throw new AccessDeniedException();
        }

        $provider = (string) $data->getProvider();
        if (!in_array($provider, CalendarSyncOrchestrator::SUPPORTED_PROVIDERS, true)) {
            throw new InvalidArgumentException('Unsupported provider');
        }

        $limiter = $this->calendarManualSyncLimiter->create(
            sprintf('legacy_calendar_sync:%d:%s', $user->getId(), $provider),
        );
        $limit = $limiter->consume(1);
        if (!$limit->isAccepted()) {
            $retryAfter = max(1, $limit->getRetryAfter()->getTimestamp() - time());
            throw new TooManyRequestsHttpException($retryAfter, 'Too many calendar sync requests.');
        }

        $requestedIds = array_values(array_unique(array_map('intval', $data->getIssueIds())));
        $issues = $this->issueRepository->findBy(['id' => $requestedIds]);

        // Prevent IDOR: every requested issue must exist and pass IssueVoter::VIEW.
        if (count($issues) !== count($requestedIds)) {
            throw new AccessDeniedException('One or more requested issues are not accessible.');
        }

        foreach ($issues as $issue) {
            if (!$this->security->isGranted(IssueVoter::VIEW, $issue)) {
                throw new AccessDeniedException('You do not have permission to sync one or more requested issues.');
            }
        }

        try {
            $this->orchestrator->syncAuthorizedIssues($user, $issues, $provider);
        } catch (CalendarReauthRequiredException $exception) {
            throw new AccessDeniedException($exception->getMessage(), $exception);
        }

        $now = UtcDateTime::now();
        $data->setMessage('Calendar synchronization completed.');
        $data->setLastSyncedAt($now);

        return $data;
    }
}
