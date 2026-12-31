<?php

declare(strict_types=1);

namespace App\Repository;

use App\Entity\Attachment;
use App\Entity\Issue;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Attachment>
 */
class AttachmentRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Attachment::class);
    }

    /**
     * @return list<string>
     */
    public function findOriginalNamesByIssue(Issue $issue): array
    {
        $rows = $this->createQueryBuilder('a')
            ->select('a.originalName')
            ->where('a.issue = :issue')
            ->setParameter('issue', $issue)
            ->getQuery()
            ->getScalarResult();

        $names = [];
        foreach ($rows as $row) {
            if (isset($row['originalName']) && is_string($row['originalName']) && $row['originalName'] !== '') {
                $names[] = $row['originalName'];
            }
        }

        return $names;
    }
}
