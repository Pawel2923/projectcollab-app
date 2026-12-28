<?php

declare(strict_types=1);

namespace App\Service\Mercure;

use App\Entity\Chat;
use App\Entity\Organization;
use App\Entity\Project;

interface MercureRecipientResolverInterface
{
    /**
     * @param list<int> $extraUserIds
     *
     * @return list<int>
     */
    public function resolveOrganizationRecipientIds(Organization $organization, array $extraUserIds = []): array;

    /**
     * @param list<int> $extraUserIds
     *
     * @return list<int>
     */
    public function resolveProjectRecipientIds(Project $project, array $extraUserIds = []): array;

    /**
     * @param list<int> $extraUserIds
     *
     * @return list<int>
     */
    public function resolveChatRecipientIds(Chat $chat, array $extraUserIds = []): array;
}
