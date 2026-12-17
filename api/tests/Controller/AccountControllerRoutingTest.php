<?php

namespace App\Tests\Controller;

use App\Controller\AccountController;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Routing\RequestContext;
use Symfony\Component\Routing\RouterInterface;

final class AccountControllerRoutingTest extends KernelTestCase
{
    public function testAccountMeRoutesMatchAccountController(): void
    {
        self::bootKernel();

        /** @var RouterInterface $router */
        $router = self::getContainer()->get(RouterInterface::class);

        $cases = [
            ['PATCH', '/core-api/users/me', 'account_update_profile', AccountController::class . '::updateProfile'],
            ['DELETE', '/core-api/users/me', 'account_delete', AccountController::class . '::deleteAccount'],
            ['GET', '/core-api/users/me/export', 'account_export', AccountController::class . '::export'],
            ['GET', '/core-api/users/me/oauth-connections', 'account_oauth_connections', AccountController::class . '::oauthConnections'],
        ];

        foreach ($cases as [$method, $path, $expectedRoute, $expectedController]) {
            $router->setContext(new RequestContext('', $method));
            $match = $router->match($path);

            self::assertSame($expectedRoute, $match['_route'], sprintf('%s %s should match %s', $method, $path, $expectedRoute));
            self::assertSame($expectedController, $match['_controller']);
        }
    }

    public function testNumericUserPatchStillMatchesApiPlatformRoute(): void
    {
        self::bootKernel();

        /** @var RouterInterface $router */
        $router = self::getContainer()->get(RouterInterface::class);
        $router->setContext(new RequestContext('', 'PATCH'));

        $match = $router->match('/core-api/users/42');

        self::assertSame('_api_/core-api/users/{id}{._format}_patch', $match['_route']);
        self::assertSame('42', $match['id']);
    }
}
