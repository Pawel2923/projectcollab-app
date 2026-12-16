<?php

namespace App\Service\Calendar;

use App\Entity\IssueCalendarEvent;
use App\Entity\UserOAuth;
use App\Exception\CalendarReauthRequiredException;
use App\Exception\CalendarTransientException;
use Google\Client;
use Google\Service\Calendar;
use Google\Service\Calendar\Event;
use Google\Service\Calendar\EventDateTime;
use Google\Service\Calendar\EventExtendedProperties;
use Google\Service\Calendar\EventSource;
use GuzzleHttp\Psr7\Utils;
use Psr\Http\Message\RequestInterface;
use Psr\Log\LoggerInterface;
use Throwable;

class GoogleCalendarService implements CalendarProviderClientInterface
{
    public const string PROVIDER_KEY = 'google';
    public const int MAX_BATCH_SIZE = 50;

    public function __construct(
        private readonly GoogleClientFactory $clientFactory,
        private readonly LoggerInterface $logger,
    ) {
    }

    public function getProviderKey(): string
    {
        return self::PROVIDER_KEY;
    }

    public function upsertEvents(
        UserOAuth $userOAuth,
        string $accessToken,
        array $operations,
        bool $recreateMissing,
    ): CalendarBatchResult {
        if ($operations === []) {
            return new CalendarBatchResult();
        }

        $client = $this->clientFactory->createForAccessToken($accessToken);
        $succeeded = [];
        $removedMissing = [];
        $failed = [];
        $hasTransientFailures = false;

        foreach (array_chunk($operations, self::MAX_BATCH_SIZE) as $chunk) {
            $chunkMap = [];
            foreach ($chunk as $op) {
                $chunkMap[$op->payload->issueId] = $op;
            }

            $results = $this->executeUpsertBatch($client, $chunk);

            foreach ($results as $key => $result) {
                if (!preg_match('/issue_(\d+)/', (string) $key, $matches)) {
                    continue;
                }

                $issueId = (int) $matches[1];
                $operation = $chunkMap[$issueId] ?? null;
                if ($operation === null) {
                    continue;
                }

                if ($result instanceof Throwable) {
                    $statusCode = (int) $result->getCode();
                    if ($statusCode === 401 || $statusCode === 403) {
                        throw new CalendarReauthRequiredException(
                            self::PROVIDER_KEY,
                            'Google Calendar rejected authorization token.',
                            $result,
                        );
                    }

                    if ($statusCode === 404 || $statusCode === 410) {
                        if ($recreateMissing) {
                            $recreated = $this->insertSingleEvent($client, $operation->payload);
                            if ($recreated !== null) {
                                $succeeded[] = $recreated;
                                continue;
                            }
                            $failed[] = $issueId;
                        } else {
                            $removedMissing[] = $issueId;
                        }
                        continue;
                    }

                    if ($statusCode === 429 || $statusCode >= 500 || $statusCode === 0) {
                        $hasTransientFailures = true;
                    }

                    $this->logger->warning('GoogleCalendarService: Failed upserting event', [
                        'issueId' => $issueId,
                        'statusCode' => $statusCode,
                        'error' => $result->getMessage(),
                    ]);
                    $failed[] = $issueId;
                    continue;
                }

                if (!$result instanceof Event) {
                    $failed[] = $issueId;
                    continue;
                }

                if ($result->getStatus() === 'cancelled') {
                    if ($recreateMissing) {
                        $recreated = $this->insertSingleEvent($client, $operation->payload);
                        if ($recreated !== null) {
                            $succeeded[] = $recreated;
                            continue;
                        }
                        $failed[] = $issueId;
                    } else {
                        $removedMissing[] = $issueId;
                    }
                    continue;
                }

                $eventId = $result->getId();
                if (!is_string($eventId) || $eventId === '') {
                    $failed[] = $issueId;
                    continue;
                }

                $succeeded[] = new CalendarUpsertSuccess(
                    issueId: $issueId,
                    externalEventId: $eventId,
                    externalHtmlLink: $result->getHtmlLink() ?: null,
                    payloadHash: $operation->payload->payloadHash,
                    externalTransactionId: $operation->payload->externalTransactionId,
                );
            }
        }

        return new CalendarBatchResult(
            succeeded: $succeeded,
            removedMissingIssueIds: $removedMissing,
            failedIssueIds: $failed,
            hasTransientFailures: $hasTransientFailures,
        );
    }

    public function deleteEvents(
        UserOAuth $userOAuth,
        string $accessToken,
        array $events,
    ): array {
        if ($events === []) {
            return [];
        }

        $client = $this->clientFactory->createForAccessToken($accessToken);
        $deletedIds = [];

        foreach (array_chunk($events, self::MAX_BATCH_SIZE) as $chunk) {
            $service = $this->createCalendarService($client);
            $client->setDefer(true);
            try {
                $batch = $service->createBatch();
                $requestCount = 0;

                foreach ($chunk as $calendarEvent) {
                    $eventRowId = $calendarEvent->getId();
                    $externalId = $calendarEvent->getExternalEventId();
                    if ($eventRowId === null || $externalId === null || $externalId === '') {
                        continue;
                    }

                    /** @var RequestInterface $request */
                    $request = $service->events->delete('primary', $externalId);
                    $batch->add($request, 'del_' . $eventRowId);
                    ++$requestCount;
                }
            } finally {
                $client->setDefer(false);
            }

            if ($requestCount === 0) {
                continue;
            }

            try {
                $results = $batch->execute();
            } catch (Throwable $exception) {
                $this->throwMappedBatchException($exception);
            }

            foreach ($results as $key => $result) {
                if (!preg_match('/del_(\d+)/', (string) $key, $matches)) {
                    continue;
                }

                $eventRowId = (int) $matches[1];
                if ($result instanceof Throwable) {
                    $code = (int) $result->getCode();
                    if ($code === 401 || $code === 403) {
                        throw new CalendarReauthRequiredException(
                            self::PROVIDER_KEY,
                            'Google Calendar rejected authorization token during delete.',
                            $result,
                        );
                    }
                    // 404/410 means already deleted on Google Calendar — treat as deleted.
                    if ($code === 404 || $code === 410) {
                        $deletedIds[] = $eventRowId;
                        continue;
                    }

                    $this->logger->warning('GoogleCalendarService: Failed deleting remote event', [
                        'calendarEventId' => $eventRowId,
                        'statusCode' => $code,
                        'error' => $result->getMessage(),
                    ]);
                    continue;
                }

                $deletedIds[] = $eventRowId;
            }
        }

        return $deletedIds;
    }

    /**
     * @param list<CalendarSyncOperation> $chunk
     * @return array<string, mixed>
     */
    protected function executeUpsertBatch(Client $client, array $chunk): array
    {
        $service = $this->createCalendarService($client);
        $client->setDefer(true);

        try {
            $batch = $service->createBatch();
            foreach ($chunk as $operation) {
                $googleEvent = $this->buildGoogleEvent($operation->payload);
                $existing = $operation->existingEvent;

                if ($existing instanceof IssueCalendarEvent && $existing->getExternalEventId()) {
                    /** @var RequestInterface $request */
                    $request = $service->events->patch('primary', $existing->getExternalEventId(), $googleEvent);
                    $body = json_decode((string) $request->getBody(), true);
                    if (is_array($body)) {
                        if (isset($body['start']) && is_array($body['start'])) {
                            $body['start']['dateTime'] = null;
                        }
                        if (isset($body['end']) && is_array($body['end'])) {
                            $body['end']['dateTime'] = null;
                        }
                        $request = $request->withBody(Utils::streamFor(json_encode($body, JSON_THROW_ON_ERROR)));
                    }
                } else {
                    /** @var RequestInterface $request */
                    $request = $service->events->insert('primary', $googleEvent);
                }

                $batch->add($request, 'issue_' . $operation->payload->issueId);
            }
        } finally {
            $client->setDefer(false);
        }

        try {
            return $batch->execute();
        } catch (Throwable $exception) {
            $this->throwMappedBatchException($exception);
        }
    }

    protected function insertSingleEvent(Client $client, CalendarEventPayload $payload): ?CalendarUpsertSuccess
    {
        try {
            $client->setDefer(false);
            $service = $this->createCalendarService($client);
            $created = $service->events->insert('primary', $this->buildGoogleEvent($payload));
            $eventId = $created->getId();

            if (!is_string($eventId) || $eventId === '') {
                return null;
            }

            return new CalendarUpsertSuccess(
                issueId: $payload->issueId,
                externalEventId: $eventId,
                externalHtmlLink: $created->getHtmlLink() ?: null,
                payloadHash: $payload->payloadHash,
                externalTransactionId: $payload->externalTransactionId,
            );
        } catch (Throwable $exception) {
            $code = (int) $exception->getCode();
            if ($code === 401 || $code === 403) {
                throw new CalendarReauthRequiredException(
                    self::PROVIDER_KEY,
                    'Google Calendar rejected authorization token.',
                    $exception,
                );
            }

            $this->logger->warning('GoogleCalendarService: Failed to re-create missing event', [
                'issueId' => $payload->issueId,
                'error' => $exception->getMessage(),
            ]);

            return null;
        }
    }

    protected function createCalendarService(Client $client): Calendar
    {
        return new Calendar($client);
    }

    public function buildGoogleEvent(CalendarEventPayload $payload): Event
    {
        $event = new Event([
            'summary' => $payload->summary,
            'description' => $payload->plainDescription,
            'start' => new EventDateTime([
                'date' => $payload->startDateYmd,
                'timeZone' => 'UTC',
            ]),
            'end' => new EventDateTime([
                'date' => $payload->endDateExclusiveYmd,
                'timeZone' => 'UTC',
            ]),
            'source' => new EventSource([
                'title' => 'ProjectCollab',
                'url' => $payload->issueUrl,
            ]),
        ]);

        $extendedProps = new EventExtendedProperties();
        $extendedProps->setPrivate([
            'projectcollab_tx' => $payload->externalTransactionId,
            'projectcollab_issue_id' => (string) $payload->issueId,
            'projectcollab_project_id' => (string) $payload->projectId,
        ]);
        $event->setExtendedProperties($extendedProps);

        return $event;
    }

    private function throwMappedBatchException(Throwable $exception): never
    {
        $code = (int) $exception->getCode();
        if ($code === 401 || $code === 403) {
            throw new CalendarReauthRequiredException(
                self::PROVIDER_KEY,
                'Google Calendar authorization failed.',
                $exception,
            );
        }

        throw new CalendarTransientException(
            self::PROVIDER_KEY,
            'Google Calendar batch request failed: ' . $exception->getMessage(),
            $code > 0 ? $code : 503,
            $exception,
        );
    }
}
