<?php

declare(strict_types=1);

namespace App\Command;

use App\Entity\Organization;
use App\Service\Organization\OrganizationImageStorage;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:cleanup-orphaned-organization-images',
    description: 'Removes orphaned organization image files that are no longer referenced in the database.',
)]
final class CleanupOrphanedOrganizationImagesCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
        private readonly OrganizationImageStorage $imageStorage,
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
            ->select('o.imagePath')
            ->from(Organization::class, 'o')
            ->where('o.imagePath IS NOT NULL')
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
            if (isset($referenced[$file['filename']])) {
                continue;
            }

            if ($file['mtime'] > $cutoffTimestamp) {
                continue;
            }

            $orphanCount++;
            if (!$dryRun) {
                $this->imageStorage->deleteNonBlocking($file['filename']);
                $deletedCount++;
            }
        }

        $io->title($dryRun ? 'Orphaned Organization Images Cleanup (DRY RUN)' : 'Orphaned Organization Images Cleanup');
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
