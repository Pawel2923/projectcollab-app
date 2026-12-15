<?php

namespace App\Service\Calendar;

use App\Entity\IssueCalendarEvent;
use App\Entity\UserOAuth;
use App\Exception\CalendarReauthRequiredException;
use App\Exception\CalendarTransientException;
use Psr\Log\LoggerInterface;
use Symfony\Contracts\HttpClient\Exception\HttpExceptionInterface;
use Symfony\Contracts\HttpClient\Exception\TransportExceptionInterface;
use Symfony\Contracts\HttpClient\HttpClientInterface;
use Throwable;

class MicrosoftCalendarService implements CalendarProviderClientInterface
{
    public const string PROVIDER_KEY = 'microsoft-entra-id';
    public const int MAX_BATCH_SIZE = 20;

    public function __construct(
        private readonly HttpClientInterface $microsoftGraphClient,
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

        $succeeded = [];
        $removedMissing = [];
        $failed = [];
        $hasTransientFailures = false;

        foreach (array_chunk($operations, self::MAX_BATCH_SIZE) as $chunk) {
            $chunkMap = [];
            $requests = [];

            foreach ($chunk as $operation) {
                $issueId = $operation->payload->issueId;
                $chunkMap[$issueId] = $operation;
                $existing = $operation->existingEvent;
                $isUpdate = $existing instanceof IssueCalendarEvent && $existing->getExternalEventId() !== null && $existing->getExternalEventId() !== '';

                $requests[] = [
                    'id' => (string) $issueId,
                    'method' => $isUpdate ? 'PATCH' : 'POST',
                    'url' => $isUpdate
                        ? '/me/events/' . rawurlencode((string) $existing->getExternalEventId())
                        : '/me/events',
                    'headers' => [
                        'Content-Type' => 'application/json',
                    ],
                    'body' => $this->buildMicrosoftEventBody($operation->payload, includeTransactionId: !$isUpdate),
                ];
            }

            $responses = $this->executeBatchRequest($accessToken, $requests);

            foreach ($responses as $item) {
                if (!is_array($item)) {
                    continue;
                }

                $issueId = (int) ($item['id'] ?? 0);
                $status = (int) ($item['status'] ?? 0);
                $body = is_array($item['body'] ?? null) ? $item['body'] : [];
                $operation = $chunkMap[$issueId] ?? null;

                if ($operation === null) {
                    continue;
                }

                if ($status === 401 || $status === 403) {
                    $this->logAuthorizationFailure('upsert', $status, $body, ['issueId' => $issueId]);
                    throw new CalendarReauthRequiredException(
                        self::PROVIDER_KEY,
                        'Microsoft Graph rejected authorization token.',
                    );
                }

                if ($status === 404 || $status === 410) {
                    if ($recreateMissing) {
                        $recreated = $this->createSingleEvent($accessToken, $operation->payload);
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

                if ($status === 200 || $status === 201) {
                    $externalId = is_string($body['id'] ?? null) ? $body['id'] : '';
                    if ($externalId === '') {
                        $failed[] = $issueId;
                        continue;
                    }

                    $webLink = is_string($body['webLink'] ?? null) ? $body['webLink'] : null;

                    $succeeded[] = new CalendarUpsertSuccess(
                        issueId: $issueId,
                        externalEventId: $externalId,
                        externalHtmlLink: $webLink,
                        payloadHash: $operation->payload->payloadHash,
                        externalTransactionId: $operation->payload->externalTransactionId,
                    );
                    continue;
                }

                if ($status === 429 || $status >= 500 || $status === 0) {
                    $hasTransientFailures = true;
                }

                $this->logger->warning('MicrosoftCalendarService: Event upsert returned non-success status', [
                    'issueId' => $issueId,
                    'status' => $status,
                ]);
                $failed[] = $issueId;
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

        $deletedIds = [];

        foreach (array_chunk($events, self::MAX_BATCH_SIZE) as $chunk) {
            $requests = [];
            foreach ($chunk as $calendarEvent) {
                $rowId = $calendarEvent->getId();
                $externalId = $calendarEvent->getExternalEventId();
                if ($rowId === null || $externalId === null || $externalId === '') {
                    continue;
                }

                $requests[] = [
                    'id' => (string) $rowId,
                    'method' => 'DELETE',
                    'url' => '/me/events/' . rawurlencode($externalId),
                ];
            }

            if ($requests === []) {
                continue;
            }

            $responses = $this->executeBatchRequest($accessToken, $requests);

            foreach ($responses as $item) {
                if (!is_array($item)) {
                    continue;
                }

                $rowId = (int) ($item['id'] ?? 0);
                $status = (int) ($item['status'] ?? 0);

                if ($status === 401 || $status === 403) {
                    $itemBody = is_array($item['body'] ?? null) ? $item['body'] : [];
                    $this->logAuthorizationFailure('delete', $status, $itemBody, ['calendarEventId' => $rowId]);
                    throw new CalendarReauthRequiredException(
                        self::PROVIDER_KEY,
                        'Microsoft Graph rejected authorization token during delete.',
                    );
                }

                if ($status === 200 || $status === 204 || $status === 404 || $status === 410) {
                    $deletedIds[] = $rowId;
                    continue;
                }

                $this->logger->warning('MicrosoftCalendarService: Failed deleting remote event', [
                    'calendarEventId' => $rowId,
                    'status' => $status,
                ]);
            }
        }

        return $deletedIds;
    }

    /**
     * @return array<string, mixed>
     */
    public function buildMicrosoftEventBody(CalendarEventPayload $payload, bool $includeTransactionId): array
    {
        $escapedDescription = nl2br(
            htmlspecialchars($payload->plainDescription, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'),
            false,
        );
        $escapedUrl = htmlspecialchars($payload->issueUrl, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

        $htmlParts = [];
        if ($escapedDescription !== '') {
            $htmlParts[] = $escapedDescription;
        }
        $htmlParts[] = sprintf('<a href="%s">Open in ProjectCollab</a>', $escapedUrl);

        $body = [
            'subject' => $payload->summary,
            'isAllDay' => true,
            'start' => [
                'dateTime' => $payload->startDateYmd . 'T00:00:00',
                'timeZone' => 'UTC',
            ],
            'end' => [
                'dateTime' => $payload->endDateExclusiveYmd . 'T00:00:00',
                'timeZone' => 'UTC',
            ],
            'body' => [
                'contentType' => 'HTML',
                'content' => implode('<br/><br/>', $htmlParts),
            ],
        ];

        if ($includeTransactionId) {
            $body['transactionId'] = $payload->externalTransactionId;
        }

        return $body;
    }

    /**
     * @param list<array<string, mixed>> $requests
     * @return list<mixed>
     */
    private function executeBatchRequest(string $accessToken, array $requests): array
    {
        try {
            $response = $this->microsoftGraphClient->request('POST', '$batch', [
                'auth_bearer' => $accessToken,
                'json' => ['requests' => $requests],
            ]);

            $payload = $response->toArray();

            return is_array($payload['responses'] ?? null) ? array_values($payload['responses']) : [];
        } catch (HttpExceptionInterface $exception) {
            $status = $exception->getResponse()->getStatusCode();
            if ($status === 401 || $status === 403) {
                $decoded = json_decode($exception->getResponse()->getContent(false), true);
                $this->logAuthorizationFailure('batch', $status, is_array($decoded) ? $decoded : []);
                throw new CalendarReauthRequiredException(
                    self::PROVIDER_KEY,
                    'Microsoft Graph batch request unauthorized.',
                    $exception,
                );
            }

            throw new CalendarTransientException(
                self::PROVIDER_KEY,
                'Microsoft Graph batch request failed with HTTP ' . $status,
                $status,
                $exception,
            );
        } catch (TransportExceptionInterface|Throwable $exception) {
            throw new CalendarTransientException(
                self::PROVIDER_KEY,
                'Microsoft Graph batch transport failed: ' . $exception->getMessage(),
                503,
                $exception,
            );
        }
    }

    private function createSingleEvent(string $accessToken, CalendarEventPayload $payload): ?CalendarUpsertSuccess
    {
        try {
            $response = $this->microsoftGraphClient->request('POST', 'me/events', [
                'auth_bearer' => $accessToken,
                'json' => $this->buildMicrosoftEventBody($payload, includeTransactionId: true),
            ]);

            if ($response->getStatusCode() !== 201 && $response->getStatusCode() !== 200) {
                return null;
            }

            $eventData = $response->toArray();
            $externalId = is_string($eventData['id'] ?? null) ? $eventData['id'] : '';
            if ($externalId === '') {
                return null;
            }

            return new CalendarUpsertSuccess(
                issueId: $payload->issueId,
                externalEventId: $externalId,
                externalHtmlLink: is_string($eventData['webLink'] ?? null) ? $eventData['webLink'] : null,
                payloadHash: $payload->payloadHash,
                externalTransactionId: $payload->externalTransactionId,
            );
        } catch (HttpExceptionInterface $exception) {
            $status = $exception->getResponse()->getStatusCode();
            if ($status === 401 || $status === 403) {
                $decoded = json_decode($exception->getResponse()->getContent(false), true);
                $this->logAuthorizationFailure('recreate', $status, is_array($decoded) ? $decoded : [], ['issueId' => $payload->issueId]);
                throw new CalendarReauthRequiredException(
                    self::PROVIDER_KEY,
                    'Microsoft Graph rejected token while re-creating event.',
                    $exception,
                );
            }

            $this->logger->warning('MicrosoftCalendarService: Failed to re-create missing event', [
                'issueId' => $payload->issueId,
                'status' => $status,
            ]);

            return null;
        } catch (Throwable $exception) {
            $this->logger->warning('MicrosoftCalendarService: Unexpected error re-creating event', [
                'issueId' => $payload->issueId,
                'error' => $exception->getMessage(),
            ]);

            return null;
        }
    }

    /**
     * @param array<string, mixed> $body
     * @param array<string, mixed> $context
     */
    private function logAuthorizationFailure(string $operation, int $status, array $body, array $context = []): void
    {
        $errorObj = is_array($body['error'] ?? null) ? $body['error'] : null;
        $graphCode = is_string($errorObj['code'] ?? null) ? $errorObj['code'] : null;
        $graphMessage = is_string($errorObj['message'] ?? null) ? $errorObj['message'] : null;

        $this->logger->warning('MicrosoftCalendarService: Graph authorization/mailbox failure', array_merge($context, [
            'operation' => $operation,
            'status' => $status,
            'graphErrorCode' => $graphCode,
            'graphErrorMessage' => $graphMessage,
            'hint' => ($status === 401 && $graphCode === null && $graphMessage === null)
                ? 'Empty 401 response from Exchange/Graph often indicates the signed-in Entra account has no Exchange Online mailbox (e.g. #EXT# guest or single-tenant config instead of common).'
                : null,
        ]));
    }
}
