<?php

namespace App\Tests\Service\Calendar;

use App\Entity\Issue;
use App\Entity\IssueCalendarEvent;
use App\Entity\Organization;
use App\Entity\Project;
use App\Entity\ProjectCalendarSync;
use App\Entity\ProjectMember;
use App\Entity\ProjectRole;
use App\Entity\User;
use App\Entity\UserOAuth;
use App\Enum\CalendarSyncScopeEnum;
use App\Enum\CalendarSyncStatusEnum;
use App\Repository\IssueCalendarEventRepository;
use App\Repository\IssueRepository;
use App\Repository\ProjectCalendarSyncRepository;
use App\Repository\ProjectRepository;
use App\Repository\UserOAuthRepository;
use App\Repository\UserRepository;
use App\Security\OAuth\OAuthTokenEncryptor;
use App\Security\ProviderService;
use App\Security\RoleHierarchy;
use App\Service\Calendar\CalendarAccessChecker;
use App\Service\Calendar\CalendarBatchResult;
use App\Service\Calendar\CalendarIssueEligibilityService;
use App\Service\Calendar\CalendarSyncOrchestrator;
use App\Service\Calendar\CalendarTokenManager;
use App\Service\Calendar\CalendarUpsertSuccess;
use App\Service\Calendar\GoogleCalendarService;
use App\Service\Calendar\MicrosoftCalendarService;
use App\Util\UrlManagerInterface;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use KnpU\OAuth2ClientBundle\Client\ClientRegistry;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use ReflectionProperty;
use Symfony\Component\Lock\LockFactory;
use Symfony\Component\Lock\Store\InMemoryStore;
use Symfony\Component\Mercure\HubInterface;

final class CalendarSyncOrchestratorTest extends TestCase
{
    private function setId(object $entity, int $id): void
    {
        (new ReflectionProperty($entity, 'id'))->setValue($entity, $id);
    }

    public function testSyncProjectSkipsUnchangedPayloadHashOnAutoSyncAndDeletesIneligibleEvents(): void
    {
        $user = (new User())->setEmail('dev@example.com');
        $this->setId($user, 10);

        $org = new Organization();
        $this->setId($org, 1);
        $project = (new Project())->setOrganization($org);
        $this->setId($project, 5);
        $project->addProjectMember(
            (new ProjectMember())->setMember($user)->setRole((new ProjectRole())->setValue('DEVELOPER')),
        );

        $encryptor = new OAuthTokenEncryptor('test-secret');
        $userOAuth = (new UserOAuth())
            ->setUser($user)
            ->setProvider('google')
            ->setAccessToken($encryptor->encrypt('valid-access-token'))
            ->setExpiresAt(new DateTimeImmutable('+1 hour'));
        $this->setId($userOAuth, 30);

        $urlManager = $this->createStub(UrlManagerInterface::class);
        $urlManager->method('getFrontendUrl')->willReturn('https://localhost/spa');
        $eligibility = new CalendarIssueEligibilityService($urlManager);

        // Issue 1: unchanged -> should be skipped on auto-sync
        $issue1 = (new Issue())
            ->setKey('PRJ-1')
            ->setTitle('Unchanged')
            ->setStartDate(new DateTimeImmutable('2026-12-10'))
            ->setEndDate(new DateTimeImmutable('2026-12-12'))
            ->setProject($project);
        $this->setId($issue1, 101);
        $payload1 = $eligibility->buildPayload($issue1, $user, 'google');
        self::assertNotNull($payload1);

        $existing1 = (new IssueCalendarEvent())
            ->setIssue($issue1)
            ->setUserOAuth($userOAuth)
            ->setProvider('google')
            ->setExternalEventId('ext-101')
            ->setPayloadHash($payload1->payloadHash);
        $this->setId($existing1, 501);

        // Issue 2: archived -> existing event should be deleted
        $issue2 = (new Issue())
            ->setKey('PRJ-2')
            ->setTitle('Archived')
            ->setStartDate(new DateTimeImmutable('2026-12-10'))
            ->setEndDate(new DateTimeImmutable('2026-12-12'))
            ->setIsArchived(true)
            ->setProject($project);
        $this->setId($issue2, 102);

        $existing2 = (new IssueCalendarEvent())
            ->setIssue($issue2)
            ->setUserOAuth($userOAuth)
            ->setProvider('google')
            ->setExternalEventId('ext-102');
        $this->setId($existing2, 502);

        // Issue 3: newly scheduled -> should be created
        $issue3 = (new Issue())
            ->setKey('PRJ-3')
            ->setTitle('New issue')
            ->setStartDate(new DateTimeImmutable('2026-12-15'))
            ->setEndDate(new DateTimeImmutable('2026-12-16'))
            ->setProject($project);
        $this->setId($issue3, 103);

        $syncConfig = (new ProjectCalendarSync())
            ->setUser($user)
            ->setProject($project)
            ->setUserOAuth($userOAuth)
            ->setProvider('google')
            ->setAutoSyncEnabled(true)
            ->setScope(CalendarSyncScopeEnum::ALL_ISSUES);

        $flushCount = 0;
        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('remove')->with($existing2);
        $em->expects(self::atLeast(2))->method('flush')->willReturnCallback(function () use (&$flushCount): void {
            ++$flushCount;
        });

        $userRepo = $this->createStub(UserRepository::class);
        $userRepo->method('find')->willReturn($user);
        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturn($project);
        $issueRepo = $this->createStub(IssueRepository::class);
        $issueRepo->method('findBy')->willReturn([$issue1, $issue2, $issue3]);
        $oauthRepo = $this->createStub(UserOAuthRepository::class);
        $oauthRepo->method('findOneBy')->willReturn($userOAuth);
        $syncRepo = $this->createStub(ProjectCalendarSyncRepository::class);
        $syncRepo->method('findOneForUserProjectProvider')->willReturn($syncConfig);

        $eventRepo = $this->createStub(IssueCalendarEventRepository::class);
        $eventRepo->method('findByUserOAuthAndProject')->willReturn([$existing1, $existing2]);
        $eventRepo->method('countByUserOAuthAndProject')->willReturnCallback(function () use (&$flushCount): int {
            self::assertGreaterThanOrEqual(1, $flushCount, 'Event rows must be flushed before counting synced events.');

            return 2;
        });

        $googleService = $this->createMock(GoogleCalendarService::class);
        $googleService->expects(self::once())
            ->method('deleteEvents')
            ->with($userOAuth, 'valid-access-token', [$existing2])
            ->willReturn([502]);
        $googleService->expects(self::once())
            ->method('upsertEvents')
            ->with(
                $userOAuth,
                'valid-access-token',
                self::callback(static fn (array $ops): bool => count($ops) === 1 && $ops[0]->payload->issueId === 103),
                false,
            )
            ->willReturn(new CalendarBatchResult(
                succeeded: [
                    new CalendarUpsertSuccess(
                        issueId: 103,
                        externalEventId: 'ext-103',
                        externalHtmlLink: 'https://calendar.google.com/103',
                        payloadHash: 'hash-103',
                        externalTransactionId: 'pc-u10-i103-google',
                    ),
                ],
            ));

        $lockFactory = new LockFactory(new InMemoryStore());
        $tokenManager = new CalendarTokenManager(
            $em,
            $this->createStub(LoggerInterface::class),
            new ProviderService($this->createStub(ClientRegistry::class)),
            $encryptor,
            $lockFactory,
        );

        $orchestrator = new CalendarSyncOrchestrator(
            entityManager: $em,
            userRepository: $userRepo,
            projectRepository: $projectRepo,
            issueRepository: $issueRepo,
            userOAuthRepository: $oauthRepo,
            projectCalendarSyncRepository: $syncRepo,
            issueCalendarEventRepository: $eventRepo,
            accessChecker: new CalendarAccessChecker(new RoleHierarchy()),
            eligibilityService: $eligibility,
            tokenManager: $tokenManager,
            googleCalendarService: $googleService,
            microsoftCalendarService: $this->createStub(MicrosoftCalendarService::class),
            lockFactory: $lockFactory,
            hub: $this->createStub(HubInterface::class),
            logger: $this->createStub(LoggerInterface::class),
        );

        $orchestrator->syncProject(10, 5, 'google', isManual: false);

        self::assertSame(CalendarSyncStatusEnum::SYNCED, $syncConfig->getSyncStatus());
        self::assertSame(2, $syncConfig->getLastSyncedCount());
        self::assertNull($syncConfig->getLastErrorCode());
    }
}
