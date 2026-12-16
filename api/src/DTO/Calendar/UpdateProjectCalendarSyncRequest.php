<?php

namespace App\DTO\Calendar;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Put;
use ApiPlatform\OpenApi\Model\Operation;
use App\Enum\CalendarSyncScopeEnum;
use App\State\Calendar\UpdateProjectCalendarSyncProcessor;
use Symfony\Component\Validator\Constraints as Assert;

#[ApiResource(
    operations: [
        new Put(
            uriTemplate: '/projects/{projectId}/calendar-sync/{provider}',
            uriVariables: [
                'projectId' => 'projectId',
                'provider' => 'provider',
            ],
            requirements: [
                'projectId' => '\d+',
                'provider' => 'google|microsoft-entra-id',
            ],
            status: 200,
            openapi: new Operation(
                tags: ['Calendar'],
                summary: 'Update project calendar auto-sync settings for a provider',
            ),
            read: false,
            output: CalendarProviderSyncStatusDto::class,
            processor: UpdateProjectCalendarSyncProcessor::class,
        ),
    ],
)]
class UpdateProjectCalendarSyncRequest
{
    #[Assert\NotNull]
    public ?bool $autoSyncEnabled = null;

    #[Assert\NotBlank]
    #[Assert\Choice(choices: [CalendarSyncScopeEnum::ALL_ISSUES->value, CalendarSyncScopeEnum::ASSIGNED_TO_ME->value])]
    public ?string $scope = null;
}
