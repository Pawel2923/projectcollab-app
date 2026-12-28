<?php

namespace App\Listener;

use App\Entity\ChatMember;
use App\Entity\OrganizationMember;
use App\Entity\ProjectMember;
use App\Entity\RoleChangeLog;
use App\Entity\User;
use App\Service\RoleCacheService;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsDoctrineListener;
use Doctrine\ORM\Event\OnFlushEventArgs;
use Doctrine\ORM\Event\PostFlushEventArgs;
use Doctrine\ORM\Events;
use Psr\Cache\InvalidArgumentException;
use Symfony\Bundle\SecurityBundle\Security;

#[AsDoctrineListener(event: Events::onFlush)]
#[AsDoctrineListener(event: Events::postFlush)]
final class RoleChangeListener
{
    /** @var array<int, int> */
    private array $pendingCacheInvalidationUserIds = [];

    public function __construct(
        private readonly Security         $security,
        private readonly RoleCacheService $roleCacheService,
    ) {
    }

    public function onFlush(OnFlushEventArgs $event): void
    {
        $entityManager = $event->getObjectManager();
        $unitOfWork = $entityManager->getUnitOfWork();

        /** @var ?User $currentUser */
        $currentUser = $this->security->getUser();
        $logMetadata = null;

        foreach ($unitOfWork->getScheduledEntityUpdates() as $entity) {
            if (
                !$entity instanceof OrganizationMember
                && !$entity instanceof ProjectMember
                && !$entity instanceof ChatMember
            ) {
                continue;
            }

            $changeSet = $unitOfWork->getEntityChangeSet($entity);
            $roleChanged = isset($changeSet['role']);
            $blockedChanged = isset($changeSet['isBlocked']);

            if (!$roleChanged && !$blockedChanged) {
                continue;
            }

            $memberId = $entity->getMember()?->getId();
            if ($memberId !== null) {
                $this->pendingCacheInvalidationUserIds[$memberId] = $memberId;
            }

            if (!$roleChanged || !$currentUser instanceof User) {
                continue;
            }

            [$oldRole, $newRole] = $changeSet['role'];

            $entityType = match (true) {
                $entity instanceof OrganizationMember => 'organization',
                $entity instanceof ProjectMember => 'project',
                $entity instanceof ChatMember => 'chat',
            };

            $entityId = match (true) {
                $entity instanceof OrganizationMember => $entity->getOrganization()?->getId(),
                $entity instanceof ProjectMember => $entity->getProject()?->getId(),
                $entity instanceof ChatMember => $entity->getChat()?->getId(),
            };

            if ($entityId === null) {
                continue;
            }

            $log = new RoleChangeLog();
            $log->setEntityType($entityType);
            $log->setEntityId($entityId);
            $log->setMember($entity->getMember());
            $log->setOldRole($oldRole?->getValue());
            $log->setNewRole($newRole?->getValue());
            $log->setChangedBy($currentUser);

            $entityManager->persist($log);
            $logMetadata ??= $entityManager->getClassMetadata(RoleChangeLog::class);
            $unitOfWork->computeChangeSet($logMetadata, $log);
        }
    }

    /**
     * @throws InvalidArgumentException
     */
    public function postFlush(PostFlushEventArgs $event): void
    {
        if ($this->pendingCacheInvalidationUserIds === []) {
            return;
        }

        $userIds = array_values($this->pendingCacheInvalidationUserIds);
        $this->pendingCacheInvalidationUserIds = [];

        foreach ($userIds as $userId) {
            $this->roleCacheService->invalidateAllUserMemberships($userId);
        }
    }
}
