<?php

declare(strict_types=1);

namespace App\Tests;

use App\Schedule;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Console\Messenger\RunCommandMessage;
use Symfony\Component\Lock\LockFactory;
use Symfony\Component\Lock\Store\InMemoryStore;
use Symfony\Component\Scheduler\RecurringMessage;
use Symfony\Contracts\Cache\CacheInterface;

final class ScheduleTest extends TestCase
{
    public function testRegistersDailyAndWeeklyMaintenanceCommands(): void
    {
        $cache = $this->createStub(CacheInterface::class);
        $lockFactory = new LockFactory(new InMemoryStore());

        $schedule = (new Schedule($cache, $lockFactory))->getSchedule();
        $recurringMessages = $schedule->getRecurringMessages();

        self::assertCount(4, $recurringMessages);

        $commands = [];
        foreach ($recurringMessages as $recurring) {
            self::assertInstanceOf(RecurringMessage::class, $recurring);
            $messages = iterator_to_array($recurring->getProvider()->getMessages(
                new \Symfony\Component\Scheduler\Generator\MessageContext(
                    'default',
                    $recurring->getId(),
                    $recurring->getTrigger(),
                    new \DateTimeImmutable(),
                )
            ));
            self::assertCount(1, $messages);
            self::assertInstanceOf(RunCommandMessage::class, $messages[0]);
            $commands[$messages[0]->input] = (string) $recurring->getTrigger();
        }

        self::assertArrayHasKey('app:purge-expired-data', $commands);
        self::assertArrayHasKey('app:cleanup-orphaned-organization-images', $commands);
        self::assertArrayHasKey('app:cleanup-orphaned-profile-images', $commands);
        self::assertArrayHasKey('app:cleanup-orphaned-project-images', $commands);
    }
}
