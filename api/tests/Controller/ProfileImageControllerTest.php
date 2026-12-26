<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\ProfileImageController;
use App\Entity\User;
use App\Exception\InvalidProfileImageException;
use App\Service\Account\ProfileImageProcessor;
use App\Service\Account\ProfileImageStorage;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use ReflectionProperty;
use RuntimeException;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\LimiterInterface;
use Symfony\Component\RateLimiter\RateLimit;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;

final class ProfileImageControllerTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . '/profile_image_ctrl_test_' . bin2hex(random_bytes(6));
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

    public function testUploadStoresWebpAssociatedWithUserIdAndReturnsImageMetadata(): void
    {
        $user = $this->makeUser(7);
        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('flush');

        $controller = $this->makeController($user, $em, true);
        $request = new Request([], [], [], [], ['file' => $this->createSquarePngUpload()]);

        $response = $controller->upload($request);

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        $payload = json_decode((string) $response->getContent(), true);
        self::assertSame(7, $payload['id']);
        self::assertNotNull($payload['imageVersion']);
        self::assertSame('/core-api/users/7/image?v=' . $payload['imageVersion'], $payload['imageUrl']);
        self::assertNotNull($user->getImagePath());
        self::assertStringStartsWith('user-7-', (string) $user->getImagePath());
    }

    public function testReplaceDeletesPreviousFile(): void
    {
        $user = $this->makeUser(7);
        $storage = new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $oldFile = $storage->store(7, 'old-bytes');
        $user->setImagePath($oldFile);
        $user->setImageVersion('oldversion123456');

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('flush');

        $controller = $this->makeController($user, $em, true, $storage);
        $request = new Request([], [], [], [], ['file' => $this->createSquarePngUpload()]);

        $response = $controller->upload($request);

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        self::assertNull($storage->resolveAbsolutePath($oldFile));
        self::assertNotSame($oldFile, $user->getImagePath());
    }

    public function testUploadDeletesNewlyStoredFileWhenFlushFails(): void
    {
        $user = $this->makeUser(7);
        $storage = new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('flush')->willThrowException(new RuntimeException('DB error'));

        $controller = $this->makeController($user, $em, true, $storage);
        $request = new Request([], [], [], [], ['file' => $this->createSquarePngUpload()]);

        try {
            $controller->upload($request);
            self::fail('Expected RuntimeException when flush fails.');
        } catch (RuntimeException) {
            self::assertSame([], $storage->listStoredFiles());
        }
    }

    public function testUploadReturnsBadRequestWhenFileFieldIsMissing(): void
    {
        $user = $this->makeUser(7);
        $em = $this->createStub(EntityManagerInterface::class);
        $controller = $this->makeController($user, $em, true);

        $response = $controller->upload(new Request());

        self::assertSame(Response::HTTP_BAD_REQUEST, $response->getStatusCode());
        $payload = json_decode((string) $response->getContent(), true);
        self::assertSame(InvalidProfileImageException::CODE_INVALID_IMAGE, $payload['error']);
    }

    public function testUploadReturnsErrorPayloadForInvalidImage(): void
    {
        $user = $this->makeUser(7);
        $em = $this->createStub(EntityManagerInterface::class);
        $controller = $this->makeController($user, $em, true);

        $path = $this->tempDir . '/not-image.txt';
        file_put_contents($path, 'plain text');
        $file = new UploadedFile($path, 'not-image.txt', 'text/plain', null, true);

        $response = $controller->upload(new Request([], [], [], [], ['file' => $file]));

        self::assertSame(Response::HTTP_UNSUPPORTED_MEDIA_TYPE, $response->getStatusCode());
        $payload = json_decode((string) $response->getContent(), true);
        self::assertSame(InvalidProfileImageException::CODE_UNSUPPORTED_TYPE, $payload['error']);
    }

    public function testDeleteClearsImageAndDeletesFile(): void
    {
        $user = $this->makeUser(7);
        $storage = new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $oldFile = $storage->store(7, 'old-bytes');
        $user->setImagePath($oldFile);
        $user->setImageVersion('oldversion123456');

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())->method('flush');

        $controller = $this->makeController($user, $em, true, $storage);
        $response = $controller->delete();

        self::assertSame(Response::HTTP_NO_CONTENT, $response->getStatusCode());
        self::assertNull($user->getImagePath());
        self::assertNull($user->getImageVersion());
        self::assertNull($storage->resolveAbsolutePath($oldFile));
    }

    public function testDeleteIsIdempotentWhenNoImageExists(): void
    {
        $user = $this->makeUser(7);
        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::never())->method('flush');

        $controller = $this->makeController($user, $em, true);
        $response = $controller->delete();

        self::assertSame(Response::HTTP_NO_CONTENT, $response->getStatusCode());
    }

    public function testUploadDeniesUnauthenticatedUser(): void
    {
        $em = $this->createStub(EntityManagerInterface::class);
        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn(null);

        $controller = new ProfileImageController(
            entityManager: $em,
            imageProcessor: new ProfileImageProcessor(),
            imageStorage: new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class)),
            security: $security,
            userRateLimiter: $this->makeLimiterFactory(true),
        );

        $this->expectException(AccessDeniedHttpException::class);
        $controller->upload(new Request());
    }

    public function testUploadReturnsTooManyRequestsWhenUserRateLimited(): void
    {
        $user = $this->makeUser(7);
        $em = $this->createStub(EntityManagerInterface::class);
        $controller = $this->makeController($user, $em, false);

        $this->expectException(TooManyRequestsHttpException::class);
        $controller->upload(new Request());
    }

    private function makeController(
        User $user,
        EntityManagerInterface $em,
        bool $userAllowed,
        ?ProfileImageStorage $storage = null,
    ): ProfileImageController {
        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($user);

        $storage ??= new ProfileImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));

        return new ProfileImageController(
            entityManager: $em,
            imageProcessor: new ProfileImageProcessor(),
            imageStorage: $storage,
            security: $security,
            userRateLimiter: $this->makeLimiterFactory($userAllowed),
        );
    }

    private function makeLimiterFactory(bool $accepted): RateLimiterFactoryInterface
    {
        $limit = new RateLimit(
            availableTokens: $accepted ? 9 : 0,
            retryAfter: new \DateTimeImmutable('+60 seconds'),
            accepted: $accepted,
            limit: 10,
        );
        $limiter = $this->createStub(LimiterInterface::class);
        $limiter->method('consume')->willReturn($limit);

        $factory = $this->createStub(RateLimiterFactoryInterface::class);
        $factory->method('create')->willReturn($limiter);

        return $factory;
    }

    private function makeUser(int $id): User
    {
        $user = new User();
        $ref = new ReflectionProperty(User::class, 'id');
        $ref->setValue($user, $id);
        return $user;
    }

    private function createSquarePngUpload(): UploadedFile
    {
        $img = imagecreatetruecolor(100, 100);
        self::assertInstanceOf(\GdImage::class, $img);
        $path = $this->tempDir . '/upload_' . bin2hex(random_bytes(4)) . '.png';
        imagepng($img, $path);

        return new UploadedFile($path, 'avatar.png', 'image/png', null, true);
    }
}
