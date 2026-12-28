<?php

declare(strict_types=1);

namespace App;

use Symfony\Component\Console\Messenger\RunCommandMessage;
use Symfony\Component\Lock\LockFactory;
use Symfony\Component\Scheduler\Attribute\AsSchedule;
use Symfony\Component\Scheduler\RecurringMessage;
use Symfony\Component\Scheduler\Schedule as SymfonySchedule;
use Symfony\Component\Scheduler\ScheduleProviderInterface;
use Symfony\Contracts\Cache\CacheInterface;

#[AsSchedule('default')]
final readonly class Schedule implements ScheduleProviderInterface
{
    public function __construct(
        private CacheInterface $cache,
        private LockFactory $lockFactory,
    ) {
    }

    public function getSchedule(): SymfonySchedule
    {
        return (new SymfonySchedule())
            ->stateful($this->cache)
            ->processOnlyLastMissedRun(true)
            ->lock($this->lockFactory->createLock('app_maintenance_schedule'))
            ->add(
                RecurringMessage::every('1 day', new RunCommandMessage('app:purge-expired-data')),
                RecurringMessage::every('1 week', new RunCommandMessage('app:cleanup-orphaned-organization-images')),
                RecurringMessage::every('1 week', new RunCommandMessage('app:cleanup-orphaned-profile-images')),
                RecurringMessage::every('1 week', new RunCommandMessage('app:cleanup-orphaned-project-images')),
            );
    }
}
