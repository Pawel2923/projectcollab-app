<?php

declare(strict_types=1);

namespace App\Doctrine\Middleware;

use Doctrine\Bundle\DoctrineBundle\Attribute\AsMiddleware;
use Doctrine\DBAL\Driver;
use Doctrine\DBAL\Driver\Connection as DriverConnection;
use Doctrine\DBAL\Driver\Middleware;
use Doctrine\DBAL\Driver\Middleware\AbstractDriverMiddleware;
use SensitiveParameter;

#[AsMiddleware]
final class UtcSessionTimezoneMiddleware implements Middleware
{
    public function wrap(Driver $driver): Driver
    {
        return new class ($driver) extends AbstractDriverMiddleware {
            public function connect(
                #[SensitiveParameter]
                array $params,
            ): DriverConnection {
                $connection = parent::connect($params);
                $connection->exec("SET TIME ZONE 'UTC'");

                return $connection;
            }
        };
    }
}
