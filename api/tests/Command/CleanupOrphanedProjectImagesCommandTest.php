<?php

declare(strict_types=1);

namespace App\Tests\Command;

use App\Command\CleanupOrphanedProjectImagesCommand;
use App\Service\Project\ProjectImageStorage;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Query;
use Doctrine\ORM\QueryBuilder;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Tester\CommandTester;

final class CleanupOrphanedProjectImagesCommandTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . '/project_image_cleanup_test_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);
    }

    protected function tearDown(): void
    {
        $this->removeDirectory($this->tempDir);
    }

    public function testDeletesOnlyOldOrphanedFiles(): void
    {
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $referencedFile = $storage->store(12, 'referenced');
        $oldOrphanFile = $storage->store(12, 'old-orphan');
        $recentOrphanFile = $storage->store(12, 'recent-orphan');

        touch($this->tempDir . '/' . $oldOrphanFile, time() - (48 * 3600));

        $command = new CleanupOrphanedProjectImagesCommand(
            $this->makeEntityManager([$referencedFile]),
            $storage,
        );
        $tester = new CommandTester($command);
        $exitCode = $tester->execute(['--grace-hours' => '24']);

        self::assertSame(Command::SUCCESS, $exitCode);
        self::assertNotNull($storage->resolveAbsolutePath($referencedFile, 12));
        self::assertNull($storage->resolveAbsolutePath($oldOrphanFile, 12));
        self::assertNotNull($storage->resolveAbsolutePath($recentOrphanFile, 12));
    }

    public function testDryRunReportsOrphansWithoutDeleting(): void
    {
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $oldOrphanFile = $storage->store(12, 'old-orphan');
        touch($this->tempDir . '/' . $oldOrphanFile, time() - (48 * 3600));

        $command = new CleanupOrphanedProjectImagesCommand(
            $this->makeEntityManager([]),
            $storage,
        );
        $tester = new CommandTester($command);
        $exitCode = $tester->execute(['--grace-hours' => '24', '--dry-run' => true]);

        self::assertSame(Command::SUCCESS, $exitCode);
        self::assertNotNull($storage->resolveAbsolutePath($oldOrphanFile, 12));
        self::assertStringContainsString('Dry run complete', $tester->getDisplay());
    }

    /**
     * @param list<string> $referencedPaths
     */
    private function makeEntityManager(array $referencedPaths): EntityManagerInterface
    {
        $rows = array_map(
            static fn(string $path): array => ['imagePath' => $path],
            $referencedPaths,
        );

        $query = $this->createStub(Query::class);
        $query->method('getScalarResult')->willReturn($rows);

        $qb = $this->createStub(QueryBuilder::class);
        $qb->method('select')->willReturnSelf();
        $qb->method('from')->willReturnSelf();
        $qb->method('where')->willReturnSelf();
        $qb->method('getQuery')->willReturn($query);

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('createQueryBuilder')->willReturn($qb);

        return $em;
    }

    private function removeDirectory(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }
        $entries = scandir($dir) ?: [];
        foreach ($entries as $entry) {
            if ($entry === '.' || $entry === '..') {
                continue;
            }
            $path = $dir . '/' . $entry;
            if (is_dir($path)) {
                $this->removeDirectory($path);
            } else {
                @unlink($path);
            }
        }
        @rmdir($dir);
    }
}
