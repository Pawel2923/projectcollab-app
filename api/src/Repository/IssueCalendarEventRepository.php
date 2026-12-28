<?php

namespace App\Repository;

use App\Entity\Issue;
use App\Entity\IssueCalendarEvent;
use App\Entity\Project;
use App\Entity\UserOAuth;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<IssueCalendarEvent>
 */
class IssueCalendarEventRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, IssueCalendarEvent::class);
    }

    /**
     * @param list<Issue> $issues
     *
     * @return array<int, IssueCalendarEvent> Map keyed by issue ID
     */
    public function findByUserOAuthAndIssues(UserOAuth $userOAuth, array $issues): array
    {
        if ($issues === []) {
            return [];
        }

        /** @var list<IssueCalendarEvent> $events */
        $events = $this->createQueryBuilder('ice')
            ->andWhere('ice.userOAuth = :userOAuth')
            ->andWhere('ice.issue IN (:issues)')
            ->setParameter('userOAuth', $userOAuth)
            ->setParameter('issues', $issues)
            ->getQuery()
            ->getResult();

        $map = [];
        foreach ($events as $event) {
            $issueId = $event->getIssue()?->getId();
            if ($issueId !== null) {
                $map[$issueId] = $event;
            }
        }

        return $map;
    }

    /**
     * @return list<IssueCalendarEvent>
     */
    public function findByUserOAuthAndProject(UserOAuth $userOAuth, Project $project): array
    {
        /** @var list<IssueCalendarEvent> $events */
        $events = $this->createQueryBuilder('ice')
            ->join('ice.issue', 'i')
            ->addSelect('i')
            ->andWhere('ice.userOAuth = :userOAuth')
            ->andWhere('i.project = :project')
            ->setParameter('userOAuth', $userOAuth)
            ->setParameter('project', $project)
            ->getQuery()
            ->getResult();

        return $events;
    }

    /**
     * @return list<IssueCalendarEvent>
     */
    public function findByIssue(Issue $issue): array
    {
        /** @var list<IssueCalendarEvent> $events */
        $events = $this->createQueryBuilder('ice')
            ->join('ice.userOAuth', 'uo')
            ->addSelect('uo')
            ->join('uo.user', 'u')
            ->addSelect('u')
            ->andWhere('ice.issue = :issue')
            ->setParameter('issue', $issue)
            ->getQuery()
            ->getResult();

        return $events;
    }

    public function countByUserOAuthAndProject(UserOAuth $userOAuth, Project $project): int
    {
        return (int) $this->createQueryBuilder('ice')
            ->select('COUNT(ice.id)')
            ->join('ice.issue', 'i')
            ->andWhere('ice.userOAuth = :userOAuth')
            ->andWhere('i.project = :project')
            ->setParameter('userOAuth', $userOAuth)
            ->setParameter('project', $project)
            ->getQuery()
            ->getSingleScalarResult();
    }
}
