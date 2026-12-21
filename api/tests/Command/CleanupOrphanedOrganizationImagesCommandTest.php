<?php

declare(strict_types=1);

namespace App\Tests\Command;

use App\Command\CleanupOrphanedOrganizationImagesCommand;
use App\Service\Organization\OrganizationImageStorage;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Query;
use Doctrine\ORM\QueryBuilder;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

final class CleanupOrphanedOrganizationImagesCommandTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . '/org_image_cleanup_test_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);
    }

    protected function tearDown(): void
    {
        if (is_dir($this->tempDir)) {
            $files = glob($this->tempDir . '/*') ?: [];
            foreach ($files as $file) {
                @unlink($file);
            }
            @rmdir($this->tempDir);
        }
    }

    public function testDeletesOnlyOldOrphanedFiles(): void
    {
        $storage = new OrganizationImageStorage($this->tempDir, $this->createMock(LoggerInterface::class));
        $referencedFile = $storage->store('referenced');
        $oldOrphanFile = $storage->store('old-orphan');
        $recentOrphanFile = $storage->store('recent-orphan');

        // Backdate oldOrphanFile by 48 hours
        touch($this->tempDir . '/' . $oldOrphanFile, time() - (48 * 3600));

        $command = new CleanupOrphanedOrganizationImagesCommand(
            $this->makeEntityManager([$referencedFile]),
            $storage,
        );
        $tester = new CommandTester($command);
        $exitCode = $tester->execute(['--grace-hours' => '24']);

        self::assertSame(Command::SUCCESS, $exitCode);
        self::assertNotNull($storage->resolveAbsolutePath($referencedFile));
        self::assertNull($storage->resolveAbsolutePath($oldOrphanFile));
        self::assertNotNull($storage->resolveAbsolutePath($recentOrphanFile));
    }

    public function testDryRunReportsOrphansWithoutDeleting(): void
    {
        $storage = new OrganizationImageStorage($this->tempDir, $this->createMock(LoggerInterface::class));
        $oldOrphanFile = $storage->store('old-orphan');
        touch($this->tempDir . '/' . $oldOrphanFile, time() - (48 * 3600));

        $command = new CleanupOrphanedOrganizationImagesCommand(
            $this->makeEntityManager([]),
            $storage,
        );
        $tester = new CommandTester($command);
        $exitCode = $tester->execute(['--grace-hours' => '24', '--dry-run' => true]);

        self::assertSame(Command::SUCCESS, $exitCode);
        self::assertNotNull($storage->resolveAbsolutePath($oldOrphanFile));
        self::assertStringContainsString('Dry run complete', $tester->getDisplay());
    }

    /**
     * @param list<string> $referencedFilenames
     */
    private function makeEntityManager(array $referencedFilenames): EntityManagerInterface
    {
        $rows = array_map(
            static fn(string $name): array => ['imagePath' => $name],
            $referencedFilenames,
        );

        $query = $this->createMock(Query::class);
        $query->method('getScalarResult')->willReturn($rows);

        $qb = $this->createMock(QueryBuilder::class);
        $qb->method('select')->willReturnSelf();
        $qb->method('from')->willReturnSelf();
        $qb->method('where')->willReturnSelf();
        $qb->method('getQuery')->willReturn($query);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('createQueryBuilder')->willReturn($qb);

        return $em;
    }
}
