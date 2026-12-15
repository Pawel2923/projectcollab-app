<?php

namespace App\DTO\Calendar;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\OpenApi\Model\Operation;
use App\State\Calendar\ProjectCalendarSyncStateProvider;

#[ApiResource(
    operations: [
        new Get(
            uriTemplate: '/projects/{projectId}/calendar-sync',
            uriVariables: [
                'projectId' => 'projectId',
            ],
            requirements: ['projectId' => '\d+'],
            openapi: new Operation(
                tags: ['Calendar'],
                summary: 'Get project calendar sync settings and status for the current user',
            ),
            provider: ProjectCalendarSyncStateProvider::class,
        ),
    ],
)]
final readonly class ProjectCalendarSyncStateDto
{
    /**
     * @param list<CalendarProviderSyncStatusDto> $providers
     */
    public function __construct(
        public int $projectId,
        public array $providers,
    ) {
    }
}
