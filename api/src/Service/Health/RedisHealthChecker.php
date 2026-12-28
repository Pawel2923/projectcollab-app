<?php

declare(strict_types=1);

namespace App\Service\Health;

use Psr\Log\LoggerInterface;
use Symfony\Component\Cache\Adapter\RedisAdapter;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Throwable;

final readonly class RedisHealthChecker implements RedisHealthCheckerInterface
{
    public function __construct(
        #[Autowire(env: 'REDIS_DSN')]
        private string $redisDsn,
        private LoggerInterface $logger,
    ) {
    }

    public function isHealthy(): bool
    {
        try {
            $client = RedisAdapter::createConnection($this->redisDsn, [
                'timeout' => 2.0,
                'read_timeout' => 2.0,
                'retry_interval' => 0,
            ]);

            $response = $client->ping();

            if ($response === true) {
                return true;
            }

            if (is_string($response)) {
                return strtoupper(ltrim($response, '+')) === 'PONG';
            }

            if (is_object($response) && method_exists($response, '__toString')) {
                return strtoupper(ltrim((string) $response, '+')) === 'PONG';
            }

            return false;
        } catch (Throwable $e) {
            $this->logger->error('Healthcheck Redis probe failed.', [
                'exception' => $e::class,
                'message' => $e->getMessage(),
            ]);

            return false;
        }
    }
}
