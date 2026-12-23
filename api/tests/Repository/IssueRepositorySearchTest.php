<?php

namespace App\Tests\Repository;

use App\Entity\User;
use App\Repository\IssueRepository;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Query;
use Doctrine\ORM\QueryBuilder;
use Doctrine\Persistence\ManagerRegistry;
use PHPUnit\Framework\TestCase;

class IssueRepositorySearchTest extends TestCase
{
    public function testSearchByTermForUserExcludesArchivedIssuesProjectsAndOrganizations(): void
    {
        $query = $this->createMock(Query::class);
        $query->expects($this->once())
            ->method('getResult')
            ->willReturn([]);

        $capturedAndWheres = [];
        $qb = $this->createStub(QueryBuilder::class);
        $qb->method('select')->willReturnSelf();
        $qb->method('from')->willReturnSelf();
        $qb->method('join')->willReturnSelf();
        $qb->method('leftJoin')->willReturnSelf();
        $qb->method('where')->willReturnSelf();
        $qb->method('andWhere')->willReturnCallback(function (string $condition) use (&$capturedAndWheres, $qb) {
            $capturedAndWheres[] = $condition;
            return $qb;
        });
        $qb->method('setParameter')->willReturnSelf();
        $qb->method('orderBy')->willReturnSelf();
        $qb->method('setMaxResults')->willReturnSelf();
        $qb->method('getQuery')->willReturn($query);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('createQueryBuilder')->willReturn($qb);

        $registry = $this->createStub(ManagerRegistry::class);
        $registry->method('getManagerForClass')->willReturn($em);

        $repository = new class ($registry, $qb) extends IssueRepository {
            public function __construct(ManagerRegistry $registry, private readonly QueryBuilder $mockQb)
            {
                parent::__construct($registry);
            }

            public function createQueryBuilder(string $alias, ?string $indexBy = null): QueryBuilder
            {
                return $this->mockQb;
            }
        };

        $repository->searchByTermForUser('%bug%', new User());

        $joinedConditions = implode(' ', $capturedAndWheres);
        $this->assertStringContainsString('i.isArchived = false', $joinedConditions);
        $this->assertStringContainsString('p.isArchived = false', $joinedConditions);
        $this->assertStringContainsString('o.isArchived = false', $joinedConditions);
    }
}
