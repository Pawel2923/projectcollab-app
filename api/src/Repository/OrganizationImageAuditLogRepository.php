<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\OrganizationImageAuditLog;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<OrganizationImageAuditLog>
 */
class OrganizationImageAuditLogRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, OrganizationImageAuditLog::class);
    }
}
