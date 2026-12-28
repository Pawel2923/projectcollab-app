<?php

declare(strict_types=1);

namespace App\Service\Mercure;

use App\Entity\Chat;
use App\Entity\Organization;
use App\Entity\Project;

interface MercureTopicPublisherInterface
{
    /**
     * @param list<int> $userIds
     */
    public function publishToUsers(array $userIds, string $topicSuffix, string $payload): void;

    /**
     * @param list<int> $extraUserIds
     */
    public function publishToOrganizationMembers(
        Organization $organization,
        string $topicSuffix,
        string $payload,
        array $extraUserIds = [],
    ): void;

    /**
     * @param list<int> $extraUserIds
     */
    public function publishToProjectMembers(
        Project $project,
        string $topicSuffix,
        string $payload,
        array $extraUserIds = [],
    ): void;

    /**
     * @param list<int> $extraUserIds
     */
    public function publishToChatMembers(
        Chat $chat,
        string $topicSuffix,
        string $payload,
        array $extraUserIds = [],
    ): void;
}
