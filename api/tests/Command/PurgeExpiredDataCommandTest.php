<?php

namespace App\Tests\Command;

use App\Command\PurgeExpiredDataCommand;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Query;
use Doctrine\ORM\QueryBuilder;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

final class PurgeExpiredDataCommandTest extends TestCase
{
    public function testDryRunReportsCountsWithoutDeleting(): void
    {
        $query = $this->createStub(Query::class);
        $query->method('getSingleScalarResult')->willReturn(3);
        $query->method('getResult')->willReturn([]);

        $qb = $this->createStub(QueryBuilder::class);
        $qb->method('select')->willReturnSelf();
        $qb->method('from')->willReturnSelf();
        $qb->method('where')->willReturnSelf();
        $qb->method('setParameter')->willReturnSelf();
        $qb->method('getQuery')->willReturn($query);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('createQueryBuilder')->willReturn($qb);
        $em->expects(self::never())->method('remove');
        $em->expects(self::never())->method('flush');

        $tester = new CommandTester(new PurgeExpiredDataCommand($em));
        $exitCode = $tester->execute(['--dry-run' => true, '--retention-days' => '30']);

        self::assertSame(Command::SUCCESS, $exitCode);
        self::assertStringContainsString('DRY RUN', $tester->getDisplay());
        self::assertStringContainsString('30 days', $tester->getDisplay());
    }
}
