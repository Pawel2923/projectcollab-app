<?php

namespace App\Repository;

use App\Entity\Project;
use App\Entity\ProjectCalendarSync;
use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<ProjectCalendarSync>
 */
class ProjectCalendarSyncRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, ProjectCalendarSync::class);
    }

    /**
     * @return list<ProjectCalendarSync>
     */
    public function findForUserAndProject(User $user, Project $project): array
    {
        /** @var list<ProjectCalendarSync> $results */
        $results = $this->findBy(['user' => $user, 'project' => $project]);

        return $results;
    }

    public function findOneForUserProjectProvider(User $user, Project $project, string $provider): ?ProjectCalendarSync
    {
        return $this->findOneBy([
            'user' => $user,
            'project' => $project,
            'provider' => $provider,
        ]);
    }

    /**
     * @return list<ProjectCalendarSync>
     */
    public function findActiveAutoSyncForProject(Project $project): array
    {
        /** @var list<ProjectCalendarSync> $results */
        $results = $this->createQueryBuilder('pcs')
            ->join('pcs.userOAuth', 'uo')
            ->addSelect('uo')
            ->join('pcs.user', 'u')
            ->addSelect('u')
            ->andWhere('pcs.project = :project')
            ->andWhere('pcs.autoSyncEnabled = true')
            ->andWhere('uo.needsReauth = false')
            ->setParameter('project', $project)
            ->getQuery()
            ->getResult();

        return $results;
    }

    /**
     * @param list<Project> $projects
     *
     * @return list<ProjectCalendarSync>
     */
    public function findForUserAndProjects(User $user, array $projects): array
    {
        if ($projects === []) {
            return [];
        }

        /** @var list<ProjectCalendarSync> $results */
        $results = $this->createQueryBuilder('pcs')
            ->andWhere('pcs.user = :user')
            ->andWhere('pcs.project IN (:projects)')
            ->setParameter('user', $user)
            ->setParameter('projects', $projects)
            ->getQuery()
            ->getResult();

        return $results;
    }
}
