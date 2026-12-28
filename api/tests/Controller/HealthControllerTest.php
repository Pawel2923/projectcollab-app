<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\HealthController;
use App\Service\Health\RedisHealthCheckerInterface;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Result;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use Symfony\Component\HttpFoundation\Response;

final class HealthControllerTest extends TestCase
{
    public function testReturnsOkWhenDatabaseAndRedisAreHealthy(): void
    {
        $result = $this->createStub(Result::class);
        $result->method('fetchOne')->willReturn(1);

        $connection = $this->createMock(Connection::class);
        $connection->expects(self::once())
            ->method('executeQuery')
            ->with('SELECT 1')
            ->willReturn($result);

        $redisChecker = $this->createStub(RedisHealthCheckerInterface::class);
        $redisChecker->method('isHealthy')->willReturn(true);

        $controller = new HealthController($connection, $redisChecker, new NullLogger());
        $response = $controller();

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        self::assertSame(['status' => 'ok'], json_decode((string) $response->getContent(), true));
        self::assertStringContainsString('no-store', (string) $response->headers->get('Cache-Control'));
    }

    public function testReturnsServiceUnavailableWhenDatabaseFails(): void
    {
        $connection = $this->createStub(Connection::class);
        $connection->method('executeQuery')->willThrowException(new \RuntimeException('pg connection refused'));

        $redisChecker = $this->createStub(RedisHealthCheckerInterface::class);
        $redisChecker->method('isHealthy')->willReturn(true);

        $controller = new HealthController($connection, $redisChecker, new NullLogger());
        $response = $controller();

        self::assertSame(Response::HTTP_SERVICE_UNAVAILABLE, $response->getStatusCode());
        self::assertSame(['status' => 'degraded'], json_decode((string) $response->getContent(), true));
        self::assertStringNotContainsString('pg connection refused', (string) $response->getContent());
    }

    public function testReturnsServiceUnavailableWhenRedisFails(): void
    {
        $result = $this->createStub(Result::class);
        $result->method('fetchOne')->willReturn(1);

        $connection = $this->createStub(Connection::class);
        $connection->method('executeQuery')->willReturn($result);

        $redisChecker = $this->createStub(RedisHealthCheckerInterface::class);
        $redisChecker->method('isHealthy')->willReturn(false);

        $controller = new HealthController($connection, $redisChecker, new NullLogger());
        $response = $controller();

        self::assertSame(Response::HTTP_SERVICE_UNAVAILABLE, $response->getStatusCode());
        self::assertSame(['status' => 'degraded'], json_decode((string) $response->getContent(), true));
    }
}
