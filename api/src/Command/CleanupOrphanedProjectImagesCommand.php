<?php

declare(strict_types=1);

namespace App\Command;

use App\Entity\Project;
use App\Service\Project\ProjectImageStorage;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:cleanup-orphaned-project-images',
    description: 'Removes orphaned project image files that are no longer referenced in the database.',
)]
final class CleanupOrphanedProjectImagesCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly ProjectImageStorage $imageStorage,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addOption('grace-hours', null, InputOption::VALUE_REQUIRED, 'Minimum age in hours before an unreferenced file is deleted', '24')
            ->addOption('dry-run', null, InputOption::VALUE_NONE, 'Report orphaned files without deleting them');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $graceHours = max(0, (int) $input->getOption('grace-hours'));
        $dryRun = (bool) $input->getOption('dry-run');

        $cutoffTimestamp = UtcDateTime::now()->modify(sprintf('-%d hours', $graceHours))->getTimestamp();

        $referencedRows = $this->entityManager->createQueryBuilder()
            ->select('p.imagePath')
            ->from(Project::class, 'p')
            ->where('p.imagePath IS NOT NULL')
            ->getQuery()
            ->getScalarResult();

        /** @var array<string, true> $referenced */
        $referenced = [];
        foreach ($referencedRows as $row) {
            if (is_string($row['imagePath']) && $row['imagePath'] !== '') {
                $referenced[$row['imagePath']] = true;
            }
        }

        $files = $this->imageStorage->listStoredFiles();
        $orphanCount = 0;
        $deletedCount = 0;

        foreach ($files as $file) {
            if (isset($referenced[$file['relativePath']])) {
                continue;
            }

            if ($file['mtime'] > $cutoffTimestamp) {
                continue;
            }

            $orphanCount++;
            if (!$dryRun) {
                $this->imageStorage->deleteNonBlocking($file['relativePath']);
                $deletedCount++;
            }
        }

        $io->title($dryRun ? 'Orphaned Project Images Cleanup (DRY RUN)' : 'Orphaned Project Images Cleanup');
        $io->definitionList(
            ['Grace window' => sprintf('%d hours', $graceHours)],
            ['Scanned files' => (string) count($files)],
            ['Referenced files' => (string) count($referenced)],
            ['Orphaned files found' => (string) $orphanCount],
            ['Orphaned files deleted' => (string) $deletedCount],
        );

        $io->success($dryRun ? 'Dry run complete. No files were deleted.' : 'Cleanup complete.');

        return Command::SUCCESS;
    }
}
