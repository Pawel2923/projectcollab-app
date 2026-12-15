<?php

namespace App\Listener;

use App\Entity\Issue;
use App\Entity\OrganizationMember;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Message\CleanupProjectCalendarMessage;
use App\Message\SyncIssueCalendarMessage;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsDoctrineListener;
use Doctrine\ORM\Event\OnClearEventArgs;
use Doctrine\ORM\Event\OnFlushEventArgs;
use Doctrine\ORM\Event\PostFlushEventArgs;
use Doctrine\ORM\Event\PostPersistEventArgs;
use Doctrine\ORM\Event\PreRemoveEventArgs;
use Doctrine\ORM\Event\PreUpdateEventArgs;
use Doctrine\ORM\Events;
use Psr\Log\LoggerInterface;
use Symfony\Component\Messenger\MessageBusInterface;
use Throwable;

/**
 * Tracks calendar-relevant domain mutations (issue create/edit/archive/assignee changes,
 * project archiving, and project/organization member removal or blocking) and dispatches
 * deduplicated async Messenger messages strictly in postFlush (after DB commit).
 */
#[AsDoctrineListener(event: Events::postPersist)]
#[AsDoctrineListener(event: Events::preUpdate)]
#[AsDoctrineListener(event: Events::onFlush)]
#[AsDoctrineListener(event: Events::preRemove)]
#[AsDoctrineListener(event: Events::postFlush)]
#[AsDoctrineListener(event: Events::onClear)]
class IssueSyncListener
{
    private const array RELEVANT_ISSUE_FIELDS = [
        'title',
        'description',
        'startDate',
        'endDate',
        'isArchived',
    ];

    /** @var array<string, array{issueId: int, projectId: int}> */
    private array $pendingIssueSyncs = [];

    /** @var array<string, array{userId: int, projectId: int}> */
    private array $pendingProjectCleanups = [];

    /** @var list<Issue> */
    private array $pendingNewIssues = [];

    public function __construct(
        private readonly MessageBusInterface $messageBus,
        private readonly LoggerInterface $logger,
    ) {
    }

    public function postPersist(PostPersistEventArgs $args): void
    {
        $entity = $args->getObject();
        if (!$entity instanceof Issue) {
            return;
        }

        if ($entity->getStartDate() === null && $entity->getEndDate() === null) {
            return;
        }

        $this->pendingNewIssues[] = $entity;
    }

    public function preUpdate(PreUpdateEventArgs $args): void
    {
        $entity = $args->getObject();

        if ($entity instanceof Issue) {
            foreach (self::RELEVANT_ISSUE_FIELDS as $field) {
                if ($args->hasChangedField($field)) {
                    $this->queueIssue($entity);
                    break;
                }
            }

            return;
        }

        if ($entity instanceof ProjectMember) {
            if ($args->hasChangedField('isBlocked') && $entity->isBlocked()) {
                $this->queueMemberProjectCleanup($entity->getMember()?->getId(), $entity->getProject()?->getId());
            }

            return;
        }

        if ($entity instanceof OrganizationMember) {
            if ($args->hasChangedField('isBlocked') && $entity->isBlocked()) {
                $this->queueOrganizationMemberCleanup($entity);
            }

            return;
        }

        if ($entity instanceof Project) {
            if ($args->hasChangedField('isArchived') && $entity->isArchived()) {
                $this->queueArchivedProjectCleanup($entity);
            }
        }
    }

    public function onFlush(OnFlushEventArgs $args): void
    {
        $uow = $args->getObjectManager()->getUnitOfWork();

        // Detect ManyToMany Issue::$assignees changes (which do not fire preUpdate scalar diffs).
        foreach ($uow->getScheduledCollectionUpdates() as $collection) {
            $owner = $collection->getOwner();
            $mapping = $collection->getMapping();
            if ($owner instanceof Issue && ($mapping['fieldName'] ?? null) === 'assignees') {
                $this->queueIssue($owner);
            }
        }

        foreach ($uow->getScheduledCollectionDeletions() as $collection) {
            $owner = $collection->getOwner();
            $mapping = $collection->getMapping();
            if ($owner instanceof Issue && ($mapping['fieldName'] ?? null) === 'assignees') {
                $this->queueIssue($owner);
            }
        }
    }

    public function preRemove(PreRemoveEventArgs $args): void
    {
        $entity = $args->getObject();

        if ($entity instanceof ProjectMember) {
            $this->queueMemberProjectCleanup($entity->getMember()?->getId(), $entity->getProject()?->getId());

            return;
        }

        if ($entity instanceof OrganizationMember) {
            $this->queueOrganizationMemberCleanup($entity);
        }
    }

    public function postFlush(PostFlushEventArgs $args): void
    {
        foreach ($this->pendingNewIssues as $newIssue) {
            $this->queueIssue($newIssue);
        }
        $this->pendingNewIssues = [];

        $issueSyncs = $this->pendingIssueSyncs;
        $projectCleanups = $this->pendingProjectCleanups;

        // Clear buffers before dispatching to avoid re-entrancy loops if any handler flushes.
        $this->pendingIssueSyncs = [];
        $this->pendingProjectCleanups = [];

        foreach ($issueSyncs as $item) {
            try {
                $this->messageBus->dispatch(new SyncIssueCalendarMessage(
                    issueId: $item['issueId'],
                    projectId: $item['projectId'],
                ));
            } catch (Throwable $exception) {
                $this->logger->error('IssueSyncListener: Failed dispatching SyncIssueCalendarMessage', [
                    'issueId' => $item['issueId'],
                    'projectId' => $item['projectId'],
                    'error' => $exception->getMessage(),
                ]);
            }
        }

        foreach ($projectCleanups as $cleanup) {
            try {
                $this->messageBus->dispatch(new CleanupProjectCalendarMessage(
                    userId: $cleanup['userId'],
                    projectId: $cleanup['projectId'],
                ));
            } catch (Throwable $exception) {
                $this->logger->error('IssueSyncListener: Failed dispatching CleanupProjectCalendarMessage', [
                    'userId' => $cleanup['userId'],
                    'projectId' => $cleanup['projectId'],
                    'error' => $exception->getMessage(),
                ]);
            }
        }
    }

    public function onClear(OnClearEventArgs $args): void
    {
        $this->pendingIssueSyncs = [];
        $this->pendingProjectCleanups = [];
        $this->pendingNewIssues = [];
    }

    private function queueIssue(Issue $issue): void
    {
        $issueId = $issue->getId();
        $projectId = $issue->getProject()?->getId();
        if ($issueId === null || $projectId === null) {
            return;
        }

        $this->pendingIssueSyncs[$projectId . ':' . $issueId] = [
            'issueId' => $issueId,
            'projectId' => $projectId,
        ];
    }

    private function queueMemberProjectCleanup(?int $userId, ?int $projectId): void
    {
        if ($userId === null || $projectId === null) {
            return;
        }

        $this->pendingProjectCleanups[$userId . ':' . $projectId] = [
            'userId' => $userId,
            'projectId' => $projectId,
        ];
    }

    private function queueOrganizationMemberCleanup(OrganizationMember $orgMember): void
    {
        $userId = $orgMember->getMember()?->getId();
        $organization = $orgMember->getOrganization();
        if ($userId === null || $organization === null) {
            return;
        }

        foreach ($organization->getProjects() as $project) {
            $this->queueMemberProjectCleanup($userId, $project->getId());
        }
    }

    private function queueArchivedProjectCleanup(Project $project): void
    {
        $projectId = $project->getId();
        if ($projectId === null) {
            return;
        }

        foreach ($project->getProjectMembers() as $member) {
            $this->queueMemberProjectCleanup($member->getMember()?->getId(), $projectId);
        }

        $organization = $project->getOrganization();
        if ($organization !== null) {
            foreach ($organization->getOrganizationMembers() as $orgMember) {
                $this->queueMemberProjectCleanup($orgMember->getMember()?->getId(), $projectId);
            }
        }
    }
}
