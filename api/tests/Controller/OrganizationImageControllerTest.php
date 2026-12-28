<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\OrganizationImageController;
use App\Entity\Organization;
use App\Entity\OrganizationImageAuditLog;
use App\Entity\User;
use App\Repository\OrganizationRepository;
use App\Security\Voter\OrganizationVoter;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\Organization\OrganizationImageProcessor;
use App\Service\Organization\OrganizationImageStorage;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\File\UploadedFile;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\TooManyRequestsHttpException;
use Symfony\Component\RateLimiter\LimiterInterface;
use Symfony\Component\RateLimiter\RateLimit;
use Symfony\Component\RateLimiter\RateLimiterFactoryInterface;
use Symfony\Component\Serializer\SerializerInterface;

final class OrganizationImageControllerTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . '/org_image_ctrl_test_' . bin2hex(random_bytes(6));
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

    public function testUploadStoresWebpRecordsAuditLogAndReturnsImageMetadata(): void
    {
        $user = $this->makeUser(7);
        $org = $this->makeOrganization(12);
        $persisted = [];

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())
            ->method('persist')
            ->willReturnCallback(static function (object $entity) use (&$persisted): void {
                $persisted[] = $entity;
            });
        $em->expects(self::once())->method('flush');

        $controller = $this->makeController($user, $org, true, $em, true, true);
        $uploadedFile = $this->createSquarePngUpload();
        $request = new Request([], [], [], [], ['file' => $uploadedFile]);

        $response = $controller->upload(12, $request);

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        $payload = json_decode((string) $response->getContent(), true);
        self::assertSame(12, $payload['id']);
        self::assertNotNull($payload['imageVersion']);
        self::assertSame('/core-api/organizations/12/image?v=' . $payload['imageVersion'], $payload['imageUrl']);
        self::assertNotNull($org->getImagePath());

        self::assertCount(1, $persisted);
        self::assertInstanceOf(OrganizationImageAuditLog::class, $persisted[0]);
        self::assertSame(7, $persisted[0]->getUserId());
        self::assertSame(12, $persisted[0]->getOrganizationId());
        self::assertSame(OrganizationImageAuditLog::ACTION_UPLOAD, $persisted[0]->getAction());
    }

    public function testReplaceDeletesPreviousFileAndRecordsReplaceAuditLog(): void
    {
        $user = $this->makeUser(7);
        $org = $this->makeOrganization(12);
        $storage = new OrganizationImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $oldFile = $storage->store('old-bytes');
        $org->setImagePath($oldFile);
        $org->setImageVersion('oldversion123456');

        $persisted = [];
        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())
            ->method('persist')
            ->willReturnCallback(static function (object $entity) use (&$persisted): void {
                $persisted[] = $entity;
            });
        $em->expects(self::once())->method('flush');

        $controller = $this->makeController($user, $org, true, $em, true, true, $storage);
        $uploadedFile = $this->createSquarePngUpload();
        $request = new Request([], [], [], [], ['file' => $uploadedFile]);

        $response = $controller->upload(12, $request);

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        self::assertNull($storage->resolveAbsolutePath($oldFile));
        self::assertInstanceOf(OrganizationImageAuditLog::class, $persisted[0]);
        self::assertSame(OrganizationImageAuditLog::ACTION_REPLACE, $persisted[0]->getAction());
    }

    public function testDeleteClearsImageDeletesFileAndRecordsRemoveAuditLog(): void
    {
        $user = $this->makeUser(7);
        $org = $this->makeOrganization(12);
        $storage = new OrganizationImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $oldFile = $storage->store('old-bytes');
        $org->setImagePath($oldFile);
        $org->setImageVersion('oldversion123456');

        $persisted = [];
        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())
            ->method('persist')
            ->willReturnCallback(static function (object $entity) use (&$persisted): void {
                $persisted[] = $entity;
            });
        $em->expects(self::once())->method('flush');

        $controller = $this->makeController($user, $org, true, $em, true, true, $storage);
        $response = $controller->delete(12);

        self::assertSame(Response::HTTP_NO_CONTENT, $response->getStatusCode());
        self::assertNull($org->getImagePath());
        self::assertNull($org->getImageVersion());
        self::assertNull($storage->resolveAbsolutePath($oldFile));
        self::assertInstanceOf(OrganizationImageAuditLog::class, $persisted[0]);
        self::assertSame(OrganizationImageAuditLog::ACTION_REMOVE, $persisted[0]->getAction());
    }

    public function testUploadDeniesNonAdminMember(): void
    {
        $user = $this->makeUser(7);
        $org = $this->makeOrganization(12);
        $em = $this->createStub(EntityManagerInterface::class);
        $controller = $this->makeController($user, $org, false, $em, true, true);

        $this->expectException(AccessDeniedHttpException::class);
        $controller->upload(12, new Request());
    }

    public function testUploadReturnsTooManyRequestsWhenUserRateLimited(): void
    {
        $user = $this->makeUser(7);
        $org = $this->makeOrganization(12);
        $em = $this->createStub(EntityManagerInterface::class);
        $controller = $this->makeController($user, $org, true, $em, false, true);

        $this->expectException(TooManyRequestsHttpException::class);
        $controller->upload(12, new Request());
    }

    public function testUploadReturnsTooManyRequestsWhenOrganizationRateLimited(): void
    {
        $user = $this->makeUser(7);
        $org = $this->makeOrganization(12);
        $em = $this->createStub(EntityManagerInterface::class);
        $controller = $this->makeController($user, $org, true, $em, true, false);

        $this->expectException(TooManyRequestsHttpException::class);
        $controller->upload(12, new Request());
    }

    private function makeController(
        User $user,
        Organization $org,
        bool $isAdmin,
        EntityManagerInterface $em,
        bool $userAllowed,
        bool $orgAllowed,
        ?OrganizationImageStorage $storage = null,
    ): OrganizationImageController {
        $orgRepo = $this->createStub(OrganizationRepository::class);
        $orgRepo->method('find')->willReturnMap([[12, $org]]);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($user);
        $security->method('isGranted')->willReturnMap([[OrganizationVoter::ADMIN, $org, $isAdmin]]);

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{}');

        $publisher = $this->createStub(MercureTopicPublisherInterface::class);

        $storage ??= new OrganizationImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));

        return new OrganizationImageController(
            organizationRepository: $orgRepo,
            entityManager: $em,
            imageProcessor: new OrganizationImageProcessor(),
            imageStorage: $storage,
            security: $security,
            mercurePublisher: $publisher,
            serializer: $serializer,
            userRateLimiter: $this->makeLimiterFactory($userAllowed),
            organizationRateLimiter: $this->makeLimiterFactory($orgAllowed),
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

    private function makeOrganization(int $id): Organization
    {
        $org = new Organization();
        $org->setName('Acme');
        $ref = new ReflectionProperty(Organization::class, 'id');
        $ref->setValue($org, $id);
        return $org;
    }

    private function createSquarePngUpload(): UploadedFile
    {
        $img = imagecreatetruecolor(100, 100);
        self::assertInstanceOf(\GdImage::class, $img);
        $path = $this->tempDir . '/upload_' . bin2hex(random_bytes(4)) . '.png';
        imagepng($img, $path);

        return new UploadedFile($path, 'logo.png', 'image/png', null, true);
    }
}
