<?php

namespace App\Repository;

use App\Entity\OrganizationMember;
use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<OrganizationMember>
 */
class OrganizationMemberRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, OrganizationMember::class);
    }

    /**
     * Checks whether two users share at least one active (non-archived) organization
     * with neither membership blocked.
     */
    public function sharesActiveOrganization(User $viewer, User $target): bool
    {
        if ($viewer->getId() === null || $target->getId() === null) {
            return false;
        }

        $result = $this->createQueryBuilder('omViewer')
            ->select('1')
            ->join('omViewer.organization', 'o')
            ->join(
                OrganizationMember::class,
                'omTarget',
                'WITH',
                'omTarget.organization = o'
            )
            ->where('o.isArchived = false')
            ->andWhere('omViewer.member = :viewer')
            ->andWhere('omViewer.isBlocked = false')
            ->andWhere('omTarget.member = :target')
            ->andWhere('omTarget.isBlocked = false')
            ->setParameter('viewer', $viewer)
            ->setParameter('target', $target)
            ->setMaxResults(1)
            ->getQuery()
            ->getOneOrNullResult();

        return $result !== null;
    }
}
