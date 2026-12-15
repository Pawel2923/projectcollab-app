<?php

namespace App\Tests\State\Calendar;

use ApiPlatform\Metadata\Exception\AccessDeniedException;
use ApiPlatform\Metadata\Post;
use App\DTO\CalendarSyncRequest;
use App\Entity\Issue;
use App\Entity\User;
use App\Repository\IssueRepository;
use App\Security\Voter\IssueVoter;
use App\Service\Calendar\CalendarSyncOrchestrator;
use App\State\CalendarSyncProcessor;
use PHPUnit\Framework\TestCase;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\RateLimiter\Storage\InMemoryStorage;

final class CalendarSyncEndpointsTest extends TestCase
{
    public function testLegacyCalendarSyncProcessorBlocksIdorForUnauthorizedIssue(): void
    {
        $user = (new User())->setEmail('attacker@example.com');
        (new ReflectionProperty($user, 'id'))->setValue($user, 1);

        $foreignIssue = new Issue();
        (new ReflectionProperty($foreignIssue, 'id'))->setValue($foreignIssue, 999);

        $security = $this->createMock(Security::class);
        $security->method('getUser')->willReturn($user);
        $security->expects(self::once())
            ->method('isGranted')
            ->with(IssueVoter::VIEW, $foreignIssue)
            ->willReturn(false);

        $issueRepo = $this->createStub(IssueRepository::class);
        $issueRepo->method('findBy')->willReturn([$foreignIssue]);

        $orchestrator = $this->createMock(CalendarSyncOrchestrator::class);
        $orchestrator->expects(self::never())->method('syncAuthorizedIssues');

        $limiterFactory = new RateLimiterFactory([
            'id' => 'calendar_manual_sync',
            'policy' => 'sliding_window',
            'limit' => 5,
            'interval' => '1 minute',
        ], new InMemoryStorage());

        $processor = new CalendarSyncProcessor($security, $issueRepo, $orchestrator, $limiterFactory);

        $request = (new CalendarSyncRequest())
            ->setProvider('google')
            ->setIssueIds([999]);

        $this->expectException(AccessDeniedException::class);
        $processor->process($request, new Post());
    }

    public function testLegacyCalendarSyncProcessorEnforcesRateLimit(): void
    {
        $user = (new User())->setEmail('member@example.com');
        (new ReflectionProperty($user, 'id'))->setValue($user, 2);

        $issue = new Issue();
        (new ReflectionProperty($issue, 'id'))->setValue($issue, 10);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($user);
        $security->method('isGranted')->willReturn(true);

        $issueRepo = $this->createStub(IssueRepository::class);
        $issueRepo->method('findBy')->willReturn([$issue]);

        $orchestrator = $this->createStub(CalendarSyncOrchestrator::class);

        $limiterFactory = new RateLimiterFactory([
            'id' => 'calendar_manual_sync',
            'policy' => 'fixed_window',
            'limit' => 1,
            'interval' => '1 minute',
        ], new InMemoryStorage());

        $processor = new CalendarSyncProcessor($security, $issueRepo, $orchestrator, $limiterFactory);

        $request = (new CalendarSyncRequest())
            ->setProvider('google')
            ->setIssueIds([10]);

        $processor->process($request, new Post());

        $this->expectException(TooManyRequestsHttpException::class);
        $processor->process($request, new Post());
    }
}
