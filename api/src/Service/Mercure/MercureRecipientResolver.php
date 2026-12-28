<?php

declare(strict_types=1);

namespace App\Service\Mercure;

use App\Entity\Chat;
use App\Entity\Organization;
use App\Entity\Project;
use Doctrine\ORM\EntityManagerInterface;

final readonly class MercureRecipientResolver implements MercureRecipientResolverInterface
{
    private const array ORG_ADMIN_ROLES = ['ADMIN', 'CREATOR'];

    public function __construct(
        private EntityManagerInterface $entityManager,
    ) {
    }

    public function resolveOrganizationRecipientIds(Organization $organization, array $extraUserIds = []): array
    {
        $organizationId = $organization->getId();
        if ($organizationId === null) {
            return $this->normalizeUserIds($extraUserIds);
        }

        $rows = $this->entityManager->createQuery(
            'SELECT DISTINCT IDENTITY(om.member) AS userId
             FROM App\Entity\OrganizationMember om
             WHERE om.organization = :organization
               AND om.isBlocked = :false'
        )
            ->setParameter('organization', $organization)
            ->setParameter('false', false)
            ->getScalarResult();

        return $this->mergeScalarIds($rows, $extraUserIds);
    }

    public function resolveProjectRecipientIds(Project $project, array $extraUserIds = []): array
    {
        $projectId = $project->getId();
        if ($projectId === null) {
            return $this->normalizeUserIds($extraUserIds);
        }

        $organization = $project->getOrganization();
        if ($organization !== null) {
            $projectMemberRows = $this->entityManager->createQuery(
                'SELECT DISTINCT IDENTITY(pm.member) AS userId
                 FROM App\Entity\ProjectMember pm
                 WHERE pm.project = :project
                   AND pm.isBlocked = :false
                   AND NOT EXISTS (
                       SELECT 1
                       FROM App\Entity\OrganizationMember om_blk
                       WHERE om_blk.organization = :organization
                         AND om_blk.member = pm.member
                         AND om_blk.isBlocked = :true
                   )'
            )
                ->setParameter('project', $project)
                ->setParameter('organization', $organization)
                ->setParameter('false', false)
                ->setParameter('true', true)
                ->getScalarResult();

            $orgAdminRows = $this->entityManager->createQuery(
                'SELECT DISTINCT IDENTITY(om.member) AS userId
                 FROM App\Entity\OrganizationMember om
                 JOIN om.role r
                 WHERE om.organization = :organization
                   AND om.isBlocked = :false
                   AND r.value IN (:adminRoles)'
            )
                ->setParameter('organization', $organization)
                ->setParameter('false', false)
                ->setParameter('adminRoles', self::ORG_ADMIN_ROLES)
                ->getScalarResult();

            return $this->mergeScalarIds([...$projectMemberRows, ...$orgAdminRows], $extraUserIds);
        }

        $projectMemberRows = $this->entityManager->createQuery(
            'SELECT DISTINCT IDENTITY(pm.member) AS userId
             FROM App\Entity\ProjectMember pm
             WHERE pm.project = :project
               AND pm.isBlocked = :false'
        )
            ->setParameter('project', $project)
            ->setParameter('false', false)
            ->getScalarResult();

        return $this->mergeScalarIds($projectMemberRows, $extraUserIds);
    }

    public function resolveChatRecipientIds(Chat $chat, array $extraUserIds = []): array
    {
        $chatId = $chat->getId();
        if ($chatId === null) {
            return $this->normalizeUserIds($extraUserIds);
        }

        $organization = $chat->getOrganization();
        if ($organization !== null) {
            $rows = $this->entityManager->createQuery(
                'SELECT DISTINCT IDENTITY(cm.member) AS userId
                 FROM App\Entity\ChatMember cm
                 WHERE cm.chat = :chat
                   AND NOT EXISTS (
                       SELECT 1
                       FROM App\Entity\OrganizationMember om_blk
                       WHERE om_blk.organization = :organization
                         AND om_blk.member = cm.member
                         AND om_blk.isBlocked = :true
                   )'
            )
                ->setParameter('chat', $chat)
                ->setParameter('organization', $organization)
                ->setParameter('true', true)
                ->getScalarResult();

            return $this->mergeScalarIds($rows, $extraUserIds);
        }

        $rows = $this->entityManager->createQuery(
            'SELECT DISTINCT IDENTITY(cm.member) AS userId
             FROM App\Entity\ChatMember cm
             WHERE cm.chat = :chat'
        )
            ->setParameter('chat', $chat)
            ->getScalarResult();

        return $this->mergeScalarIds($rows, $extraUserIds);
    }

    /**
     * @param list<array<string, mixed>> $rows
     * @param list<int>                  $extraUserIds
     *
     * @return list<int>
     */
    private function mergeScalarIds(array $rows, array $extraUserIds): array
    {
        $ids = $extraUserIds;
        foreach ($rows as $row) {
            if (isset($row['userId']) && is_numeric($row['userId'])) {
                $ids[] = (int) $row['userId'];
            }
        }

        return $this->normalizeUserIds($ids);
    }

    /**
     * @param list<int> $userIds
     *
     * @return list<int>
     */
    private function normalizeUserIds(array $userIds): array
    {
        $unique = [];
        foreach ($userIds as $userId) {
            if ($userId > 0) {
                $unique[$userId] = $userId;
            }
        }

        return array_values($unique);
    }
}
