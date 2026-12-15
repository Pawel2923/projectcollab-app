<?php

namespace App\Tests\Service\Calendar;

use App\Entity\Issue;
use App\Entity\IssueCalendarEvent;
use App\Entity\UserOAuth;
use App\Exception\CalendarReauthRequiredException;
use App\Service\Calendar\CalendarEventPayload;
use App\Service\Calendar\CalendarSyncOperation;
use App\Service\Calendar\MicrosoftCalendarService;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use ReflectionProperty;
use Symfony\Component\HttpClient\MockHttpClient;
use Symfony\Component\HttpClient\Response\MockResponse;

final class MicrosoftCalendarServiceTest extends TestCase
{
    private function makePayload(int $issueId, string $description = 'Normal text'): CalendarEventPayload
    {
        return new CalendarEventPayload(
            issueId: $issueId,
            projectId: 7,
            summary: "WEB-{$issueId} - Task {$issueId}",
            plainDescription: $description,
            issueUrl: "https://localhost/spa/organizations/1/projects/7/issues/{$issueId}",
            startDateYmd: '2026-12-10',
            endDateExclusiveYmd: '2026-12-12',
            externalTransactionId: "pc-u1-i{$issueId}-microsoft-entra-id",
            payloadHash: str_repeat('a', 64),
        );
    }

    public function testEscapesHtmlInDescriptionAndIncludesTransactionIdOnCreate(): void
    {
        $service = new MicrosoftCalendarService(new MockHttpClient(), $this->createStub(LoggerInterface::class));
        $payload = $this->makePayload(5, '<script>alert("xss")</script>');

        $body = $service->buildMicrosoftEventBody($payload, includeTransactionId: true);

        self::assertSame('pc-u1-i5-microsoft-entra-id', $body['transactionId']);
        self::assertStringNotContainsString('<script>', $body['body']['content']);
        self::assertStringContainsString('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;', $body['body']['content']);
        self::assertStringContainsString('Open in ProjectCollab', $body['body']['content']);
    }

    public function testUpsertEventsHandlesPartialBatchFailuresWithoutCrashingAndChunksAt20(): void
    {
        $batchCount = 0;
        $mockClient = new MockHttpClient(function (string $method, string $url, array $options) use (&$batchCount): MockResponse {
            ++$batchCount;
            $requestPayload = json_decode($options['body'] ?? '{}', true);
            $requests = $requestPayload['requests'] ?? [];
            self::assertLessThanOrEqual(20, count($requests));

            $responses = [];
            foreach ($requests as $req) {
                $id = (int) $req['id'];
                if ($id === 2) {
                    $responses[] = ['id' => '2', 'status' => 400, 'body' => ['error' => ['message' => 'Bad request']]];
                } else {
                    $responses[] = [
                        'id' => (string) $id,
                        'status' => 201,
                        'body' => ['id' => 'ms-evt-' . $id, 'webLink' => 'https://outlook.example/' . $id],
                    ];
                }
            }

            return new MockResponse(json_encode(['responses' => $responses], JSON_THROW_ON_ERROR), ['http_code' => 200]);
        }, 'https://graph.microsoft.com/v1.0/');

        $service = new MicrosoftCalendarService($mockClient, $this->createStub(LoggerInterface::class));
        $userOAuth = (new UserOAuth())->setProvider('microsoft-entra-id');

        $operations = [];
        for ($i = 1; $i <= 21; ++$i) {
            $operations[] = new CalendarSyncOperation(new Issue(), $this->makePayload($i));
        }

        $result = $service->upsertEvents($userOAuth, 'access-token', $operations, recreateMissing: true);

        self::assertSame(2, $batchCount);
        self::assertCount(20, $result->succeeded);
        self::assertSame([2], $result->failedIssueIds);
    }

    public function testUpsertEventsThrowsReauthRequiredOn401(): void
    {
        $mockClient = new MockHttpClient([
            new MockResponse(json_encode([
                'responses' => [
                    ['id' => '1', 'status' => 401, 'body' => null],
                ],
            ], JSON_THROW_ON_ERROR), ['http_code' => 200]),
        ], 'https://graph.microsoft.com/v1.0/');

        $logger = $this->createMock(LoggerInterface::class);
        $logger->expects(self::once())
            ->method('warning')
            ->with(
                'MicrosoftCalendarService: Graph authorization/mailbox failure',
                self::callback(static fn (array $ctx): bool => ($ctx['status'] ?? null) === 401 && is_string($ctx['hint'] ?? null)),
            );

        $service = new MicrosoftCalendarService($mockClient, $logger);
        $userOAuth = (new UserOAuth())->setProvider('microsoft-entra-id');

        $this->expectException(CalendarReauthRequiredException::class);
        $service->upsertEvents(
            $userOAuth,
            'expired-token',
            [new CalendarSyncOperation(new Issue(), $this->makePayload(1))],
            recreateMissing: false,
        );
    }

    public function testDeleteEventsTreats204And404AsDeleted(): void
    {
        $mockClient = new MockHttpClient([
            new MockResponse(json_encode([
                'responses' => [
                    ['id' => '100', 'status' => 204],
                    ['id' => '101', 'status' => 404],
                ],
            ], JSON_THROW_ON_ERROR), ['http_code' => 200]),
        ], 'https://graph.microsoft.com/v1.0/');

        $service = new MicrosoftCalendarService($mockClient, $this->createStub(LoggerInterface::class));
        $userOAuth = (new UserOAuth())->setProvider('microsoft-entra-id');

        $evt1 = (new IssueCalendarEvent())->setExternalEventId('ext-1');
        (new ReflectionProperty($evt1, 'id'))->setValue($evt1, 100);
        $evt2 = (new IssueCalendarEvent())->setExternalEventId('ext-2');
        (new ReflectionProperty($evt2, 'id'))->setValue($evt2, 101);

        $deleted = $service->deleteEvents($userOAuth, 'access-token', [$evt1, $evt2]);

        self::assertSame([100, 101], $deleted);
    }
}
