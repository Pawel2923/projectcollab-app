<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\GetProfileImageController;
use App\Entity\User;
use App\Repository\OrganizationMemberRepository;
use App\Repository\UserRepository;
use App\Service\Account\ProfileImageStorage;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class GetProfileImageControllerTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . '/profile_image_get_test_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);
    }

    protected function tearDown(): void
    {
        if (is_dir($this->tempDir)) {
            $files = glob($this->tempDir . '/*') ?: [];
            foreach ($files as $file) {
                @unlink($file);
            }
            @rmdir($this->tempDir);
        }
    }

    public function testServesImageToSameOrganizationMemberWithSecurityAndCacheHeaders(): void
    {
        $storage = new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $filename = $storage->store(12, 'webp-bytes');
        $viewer = $this->makeUser(5);
        $target = $this->makeUser(12, $filename, 'abcdef0123456789');

        $controller = $this->makeController($viewer, $target, true, false, $storage);
        $response = $controller->getProfileImage(12, new Request());

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        self::assertSame('image/webp', $response->headers->get('Content-Type'));
        self::assertSame('inline', $response->headers->get('Content-Disposition'));
        self::assertSame('nosniff', $response->headers->get('X-Content-Type-Options'));
        self::assertStringContainsString('private', (string) $response->headers->get('Cache-Control'));
        self::assertStringContainsString('max-age=3600', (string) $response->headers->get('Cache-Control'));
        self::assertSame('"abcdef0123456789"', $response->headers->get('ETag'));
    }

    public function testReturns304NotModifiedWhenEtagMatches(): void
    {
        $storage = new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $filename = $storage->store(12, 'webp-bytes');
        $viewer = $this->makeUser(5);
        $target = $this->makeUser(12, $filename, 'abcdef0123456789');

        $controller = $this->makeController($viewer, $target, true, false, $storage);
        $request = new Request();
        $request->headers->set('If-None-Match', '"abcdef0123456789"');

        $response = $controller->getProfileImage(12, $request);

        self::assertSame(Response::HTTP_NOT_MODIFIED, $response->getStatusCode());
    }

    public function testAllowsUserToViewOwnProfileImageWithoutSharingAnOrganization(): void
    {
        $storage = new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $filename = $storage->store(12, 'webp-bytes');
        $user = $this->makeUser(12, $filename, 'abcdef0123456789');

        $controller = $this->makeController($user, $user, false, false, $storage);
        $response = $controller->getProfileImage(12, new Request());

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
    }

    public function testAllowsAdminToViewProfileImage(): void
    {
        $storage = new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $filename = $storage->store(12, 'webp-bytes');
        $admin = $this->makeUser(1);
        $target = $this->makeUser(12, $filename, 'abcdef0123456789');

        $controller = $this->makeController($admin, $target, false, true, $storage);
        $response = $controller->getProfileImage(12, new Request());

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
    }

    public function testReturns404ForNonMemberWithoutLeakingExistence(): void
    {
        $storage = new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $filename = $storage->store(12, 'webp-bytes');
        $viewer = $this->makeUser(5);
        $target = $this->makeUser(12, $filename, 'abcdef0123456789');

        $controller = $this->makeController($viewer, $target, false, false, $storage);

        $this->expectException(NotFoundHttpException::class);
        $controller->getProfileImage(12, new Request());
    }

    public function testReturns404ForDeletedUser(): void
    {
        $storage = new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $filename = $storage->store(12, 'webp-bytes');
        $viewer = $this->makeUser(5);
        $target = $this->makeUser(12, $filename, 'abcdef0123456789');
        $target->setDeletedAt(new \DateTimeImmutable());

        $controller = $this->makeController($viewer, $target, true, false, $storage);

        $this->expectException(NotFoundHttpException::class);
        $controller->getProfileImage(12, new Request());
    }

    public function testDeniesUnauthenticatedViewer(): void
    {
        $storage = new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn(null);

        $controller = new GetProfileImageController(
            userRepository: $this->createStub(UserRepository::class),
            organizationMemberRepository: $this->createStub(OrganizationMemberRepository::class),
            imageStorage: $storage,
            security: $security,
        );

        $this->expectException(AccessDeniedHttpException::class);
        $controller->getProfileImage(12, new Request());
    }

    private function makeController(
        User $viewer,
        ?User $target,
        bool $sharesOrganization,
        bool $isAdmin,
        ProfileImageStorage $storage,
    ): GetProfileImageController {
        $userRepo = $this->createStub(UserRepository::class);
        $userRepo->method('find')->willReturnMap([[12, $target]]);

        $orgMemberRepo = $this->createStub(OrganizationMemberRepository::class);
        $orgMemberRepo->method('sharesActiveOrganization')->willReturn($sharesOrganization);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($viewer);
        $security->method('isGranted')->willReturnMap([['ROLE_ADMIN', null, $isAdmin]]);

        return new GetProfileImageController(
            userRepository: $userRepo,
            organizationMemberRepository: $orgMemberRepo,
            imageStorage: $storage,
            security: $security,
        );
    }

    private function makeUser(int $id, ?string $imagePath = null, ?string $imageVersion = null): User
    {
        $user = new User();
        $user->setImagePath($imagePath);
        $user->setImageVersion($imageVersion);
        $ref = new ReflectionProperty(User::class, 'id');
        $ref->setValue($user, $id);
        return $user;
    }
}
