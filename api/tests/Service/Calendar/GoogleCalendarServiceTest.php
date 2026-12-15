<?php

namespace App\Tests\Service\Calendar;

use App\Entity\Issue;
use App\Entity\UserOAuth;
use App\Service\Calendar\CalendarEventPayload;
use App\Service\Calendar\CalendarSyncOperation;
use App\Service\Calendar\CalendarUpsertSuccess;
use App\Service\Calendar\GoogleCalendarService;
use App\Service\Calendar\GoogleClientFactory;
use Exception;
use Google\Client;
use Google\Service\Calendar\Event;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;

final class GoogleCalendarServiceTest extends TestCase
{
    private function makePayload(int $issueId): CalendarEventPayload
    {
        return new CalendarEventPayload(
            issueId: $issueId,
            projectId: 7,
            summary: "WEB-{$issueId} - Task {$issueId}",
            plainDescription: 'Desc',
            issueUrl: "https://localhost/spa/organizations/1/projects/7/issues/{$issueId}",
            startDateYmd: '2026-12-10',
            endDateExclusiveYmd: '2026-12-12',
            externalTransactionId: "pc-u1-i{$issueId}-google",
            payloadHash: str_repeat('b', 64),
        );
    }

    public function testBuildGoogleEventSetsExtendedPrivateProperties(): void
    {
        $service = new GoogleCalendarService(new GoogleClientFactory(), $this->createStub(LoggerInterface::class));
        $event = $service->buildGoogleEvent($this->makePayload(99));

        self::assertSame('WEB-99 - Task 99', $event->getSummary());
        self::assertSame('2026-12-10', $event->getStart()->getDate());
        self::assertSame('2026-12-12', $event->getEnd()->getDate());
        self::assertSame([
            'projectcollab_tx' => 'pc-u1-i99-google',
            'projectcollab_issue_id' => '99',
            'projectcollab_project_id' => '7',
        ], $event->getExtendedProperties()->getPrivate());
    }

    public function testUpsertEventsChunksAt50AndDistinguishesManualRecreateVsAutoSyncCleanupOn404(): void
    {
        $factory = new GoogleClientFactory();
        $logger = $this->createStub(LoggerInterface::class);

        $chunkSizes = [];
        $recreatedIssues = [];

        $service = new class($factory, $logger, $chunkSizes, $recreatedIssues) extends GoogleCalendarService {
            /** @var list<int> */
            public array $capturedChunks;
            /** @var list<int> */
            public array $capturedRecreates;

            public function __construct(
                GoogleClientFactory $clientFactory,
                LoggerInterface $logger,
                array &$chunkSizes,
                array &$recreatedIssues,
            ) {
                parent::__construct($clientFactory, $logger);
                $this->capturedChunks = &$chunkSizes;
                $this->capturedRecreates = &$recreatedIssues;
            }

            protected function executeUpsertBatch(Client $client, array $chunk): array
            {
                $this->capturedChunks[] = count($chunk);
                $out = [];
                foreach ($chunk as $op) {
                    if ($op->payload->issueId === 1) {
                        $out['response-issue_1'] = new Exception('Not found', 404);
                    } else {
                        $out['response-issue_' . $op->payload->issueId] = new Event([
                            'id' => 'g-evt-' . $op->payload->issueId,
                            'htmlLink' => 'https://calendar.google.com/event/' . $op->payload->issueId,
                        ]);
                    }
                }

                return $out;
            }

            protected function insertSingleEvent(Client $client, CalendarEventPayload $payload): ?CalendarUpsertSuccess
            {
                $this->capturedRecreates[] = $payload->issueId;

                return new CalendarUpsertSuccess(
                    issueId: $payload->issueId,
                    externalEventId: 'recreated-' . $payload->issueId,
                    externalHtmlLink: 'https://calendar.google.com/recreated',
                    payloadHash: $payload->payloadHash,
                    externalTransactionId: $payload->externalTransactionId,
                );
            }
        };

        $operations = [];
        for ($i = 1; $i <= 52; ++$i) {
            $operations[] = new CalendarSyncOperation(new Issue(), $this->makePayload($i));
        }

        // Auto-sync (recreateMissing=false): 404 marks issue for local mapping removal rather than resurrecting
        $autoResult = $service->upsertEvents((new UserOAuth())->setProvider('google'), 'tok', $operations, recreateMissing: false);
        self::assertSame([50, 2], $chunkSizes);
        self::assertSame([1], $autoResult->removedMissingIssueIds);
        self::assertSame([], $recreatedIssues);

        // Manual sync (recreateMissing=true): 404 re-creates the missing event
        $manualResult = $service->upsertEvents(
            (new UserOAuth())->setProvider('google'),
            'tok',
            [new CalendarSyncOperation(new Issue(), $this->makePayload(1))],
            recreateMissing: true,
        );
        self::assertSame([1], $recreatedIssues);
        self::assertCount(1, $manualResult->succeeded);
        self::assertSame('recreated-1', $manualResult->succeeded[0]->externalEventId);
    }
}
