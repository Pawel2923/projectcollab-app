<?php

declare(strict_types=1);

namespace App\Service\Health;

interface RedisHealthCheckerInterface
{
    public function isHealthy(): bool;
}
