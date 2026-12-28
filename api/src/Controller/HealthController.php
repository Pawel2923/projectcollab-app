<?php

declare(strict_types=1);

namespace App\Controller;

use App\Service\Health\RedisHealthCheckerInterface;
use Doctrine\DBAL\Connection;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Throwable;

final readonly class HealthController
{
    public function __construct(
        private Connection $connection,
        private RedisHealthCheckerInterface $redisHealthChecker,
        private LoggerInterface $logger,
    ) {
    }

    #[Route(path: '/core-api/health', name: 'api_health', methods: ['GET'])]
    public function __invoke(): JsonResponse
    {
        $databaseHealthy = $this->checkDatabase();
        $redisHealthy = $this->redisHealthChecker->isHealthy();
        $healthy = $databaseHealthy && $redisHealthy;

        return new JsonResponse(
            ['status' => $healthy ? 'ok' : 'degraded'],
            $healthy ? Response::HTTP_OK : Response::HTTP_SERVICE_UNAVAILABLE,
            ['Cache-Control' => 'no-store'],
        );
    }

    private function checkDatabase(): bool
    {
        try {
            $this->connection->executeQuery('SELECT 1')->fetchOne();

            return true;
        } catch (Throwable $e) {
            $this->logger->error('Healthcheck database probe failed.', [
                'exception' => $e::class,
                'message' => $e->getMessage(),
            ]);

            return false;
        }
    }
}
