<?php

namespace App\Command;

use App\Entity\Comment;
use App\Entity\Message;
use App\Entity\RefreshToken;
use App\Entity\Report;
use App\Entity\ResetPasswordRequest;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\Console\Style\SymfonyStyle;

#[AsCommand(
    name: 'app:purge-expired-data',
    description: 'Purges expired auth tokens, password-reset requests, old soft-deleted records, and expired reports per GDPR Art. 5(1)(e).',
)]
final class PurgeExpiredDataCommand extends Command
{
    public function __construct(
        private readonly EntityManagerInterface $entityManager,
    ) {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this
            ->addOption('retention-days', null, InputOption::VALUE_REQUIRED, 'Retention window in days for soft-deleted records and generated reports', '90')
            ->addOption('dry-run', null, InputOption::VALUE_NONE, 'Report counts without deleting any records');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $io = new SymfonyStyle($input, $output);
        $retentionDays = max(1, (int) $input->getOption('retention-days'));
        $dryRun = (bool) $input->getOption('dry-run');

        $now = UtcDateTime::now();
        $cutoff = $now->modify(sprintf('-%d days', $retentionDays));

        $counts = [
            'expired_refresh_tokens' => $this->purgeByDql(
                RefreshToken::class,
                'e.valid < :now',
                ['now' => $now],
                $dryRun,
            ),
            'expired_reset_password_requests' => $this->purgeByDql(
                ResetPasswordRequest::class,
                'e.expiresAt < :now',
                ['now' => $now],
                $dryRun,
            ),
            'old_reports' => $this->purgeReports($cutoff, $dryRun),
            'old_archived_comments' => $this->purgeByDql(
                Comment::class,
                'e.isArchived = true AND e.updatedAt < :cutoff',
                ['cutoff' => $cutoff],
                $dryRun,
            ),
            'old_deleted_messages' => $this->purgeByDql(
                Message::class,
                'e.isDeleted = true AND e.updatedAt < :cutoff',
                ['cutoff' => $cutoff],
                $dryRun,
            ),
        ];

        $io->title($dryRun ? 'GDPR Data Retention Purge (DRY RUN)' : 'GDPR Data Retention Purge');
        $io->definitionList(
            ['Retention window' => sprintf('%d days (cutoff %s)', $retentionDays, $cutoff->format('Y-m-d H:i:s \U\T\C'))],
            ['Expired refresh tokens' => (string) $counts['expired_refresh_tokens']],
            ['Expired password reset requests' => (string) $counts['expired_reset_password_requests']],
            ['Expired reports' => (string) $counts['old_reports']],
            ['Archived comments past retention' => (string) $counts['old_archived_comments']],
            ['Deleted messages past retention' => (string) $counts['old_deleted_messages']],
        );

        $io->success($dryRun ? 'Dry run complete. No data was modified.' : 'Expired data purge complete.');

        return Command::SUCCESS;
    }

    /**
     * @param class-string         $entityClass
     * @param array<string, mixed> $params
     */
    private function purgeByDql(string $entityClass, string $where, array $params, bool $dryRun): int
    {
        if ($dryRun) {
            $qb = $this->entityManager->createQueryBuilder()
                ->select('COUNT(e.id)')
                ->from($entityClass, 'e')
                ->where($where);
            foreach ($params as $key => $value) {
                $qb->setParameter($key, $value);
            }

            return (int) $qb->getQuery()->getSingleScalarResult();
        }

        $qb = $this->entityManager->createQueryBuilder()
            ->delete($entityClass, 'e')
            ->where($where);
        foreach ($params as $key => $value) {
            $qb->setParameter($key, $value);
        }

        return (int) $qb->getQuery()->execute();
    }

    private function purgeReports(\DateTimeImmutable $cutoff, bool $dryRun): int
    {
        $reports = $this->entityManager->createQueryBuilder()
            ->select('r')
            ->from(Report::class, 'r')
            ->where('r.createdAt < :cutoff')
            ->setParameter('cutoff', $cutoff)
            ->getQuery()
            ->getResult();

        $count = count($reports);
        if ($dryRun || $count === 0) {
            return $count;
        }

        // Remove via EntityManager so ReportRemoveListener cleans up disk files
        foreach ($reports as $report) {
            $this->entityManager->remove($report);
        }
        $this->entityManager->flush();

        return $count;
    }
}
