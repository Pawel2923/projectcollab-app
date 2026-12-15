<?php

namespace App\DTO\Calendar;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Post;
use ApiPlatform\OpenApi\Model\Operation;
use App\State\Calendar\TriggerProjectCalendarSyncProcessor;

#[ApiResource(
    operations: [
        new Post(
            uriTemplate: '/projects/{projectId}/calendar-sync/{provider}/sync',
            uriVariables: [
                'projectId' => 'projectId',
                'provider' => 'provider',
            ],
            requirements: [
                'projectId' => '\d+',
                'provider' => 'google|microsoft-entra-id',
            ],
            status: 202,
            openapi: new Operation(
                tags: ['Calendar'],
                summary: 'Queue a manual calendar synchronization for a project and provider',
            ),
            read: false,
            output: CalendarProviderSyncStatusDto::class,
            processor: TriggerProjectCalendarSyncProcessor::class,
        ),
    ],
)]
class TriggerProjectCalendarSyncRequest
{
}
