<?php

declare(strict_types=1);

namespace App\Service\Mercure;

use App\Entity\Chat;
use App\Entity\Organization;
use App\Entity\Project;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;

final readonly class MercureTopicPublisher implements MercureTopicPublisherInterface
{
    public function __construct(
        private HubInterface $hub,
        private MercureRecipientResolverInterface $recipientResolver,
    ) {
    }

    public function publishToUsers(array $userIds, string $topicSuffix, string $payload): void
    {
        $normalizedSuffix = '/' . ltrim($topicSuffix, '/');
        $topics = [];
        $seen = [];

        foreach ($userIds as $userId) {
            if ($userId <= 0 || isset($seen[$userId])) {
                continue;
            }
            $seen[$userId] = true;
            $topics[] = sprintf('/users/%d%s', $userId, $normalizedSuffix);
        }

        if ($topics === []) {
            return;
        }

        $this->hub->publish(new Update($topics, $payload, true));
    }

    public function publishToOrganizationMembers(
        Organization $organization,
        string $topicSuffix,
        string $payload,
        array $extraUserIds = [],
    ): void {
        $recipientIds = $this->recipientResolver->resolveOrganizationRecipientIds($organization, $extraUserIds);
        $this->publishToUsers($recipientIds, $topicSuffix, $payload);
    }

    public function publishToProjectMembers(
        Project $project,
        string $topicSuffix,
        string $payload,
        array $extraUserIds = [],
    ): void {
        $recipientIds = $this->recipientResolver->resolveProjectRecipientIds($project, $extraUserIds);
        $this->publishToUsers($recipientIds, $topicSuffix, $payload);
    }

    public function publishToChatMembers(
        Chat $chat,
        string $topicSuffix,
        string $payload,
        array $extraUserIds = [],
    ): void {
        $recipientIds = $this->recipientResolver->resolveChatRecipientIds($chat, $extraUserIds);
        $this->publishToUsers($recipientIds, $topicSuffix, $payload);
    }
}
