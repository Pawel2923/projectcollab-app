<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\ProjectImageController;
use App\Entity\Organization;
use App\Entity\Project;
use App\Entity\ProjectImageAuditLog;
use App\Entity\User;
use App\Repository\ProjectRepository;
use App\Security\Voter\ProjectVoter;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\Project\ProjectImageProcessor;
use App\Service\Project\ProjectImageStorage;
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

final class ProjectImageControllerTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . '/project_image_ctrl_test_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);
    }

    protected function tearDown(): void
    {
        $this->removeDirectory($this->tempDir);
    }

    public function testUploadStoresWebpUnderOrgDirRecordsAuditLogAndReturnsImageMetadata(): void
    {
        $user = $this->makeUser(7);
        $project = $this->makeProject(25, 12);
        $persisted = [];

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())
            ->method('persist')
            ->willReturnCallback(static function (object $entity) use (&$persisted): void {
                $persisted[] = $entity;
            });
        $em->expects(self::once())->method('flush');

        $controller = $this->makeController($user, $project, true, $em, true, true);
        $request = new Request([], [], [], [], ['file' => $this->createSquarePngUpload()]);

        $response = $controller->upload(25, $request);

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        $payload = json_decode((string) $response->getContent(), true);
        self::assertSame(25, $payload['id']);
        self::assertNotNull($payload['imageVersion']);
        self::assertSame('/core-api/projects/25/image?v=' . $payload['imageVersion'], $payload['imageUrl']);
        self::assertStringStartsWith('12/', (string) $project->getImagePath());

        self::assertCount(1, $persisted);
        self::assertInstanceOf(ProjectImageAuditLog::class, $persisted[0]);
        self::assertSame(7, $persisted[0]->getUserId());
        self::assertSame(25, $persisted[0]->getProjectId());
        self::assertSame(12, $persisted[0]->getOrganizationId());
        self::assertSame(ProjectImageAuditLog::ACTION_UPLOAD, $persisted[0]->getAction());
    }

    public function testReplaceDeletesPreviousFileAndRecordsReplaceAuditLog(): void
    {
        $user = $this->makeUser(7);
        $project = $this->makeProject(25, 12);
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $oldPath = $storage->store(12, 'old-bytes');
        $project->setImagePath($oldPath);
        $project->setImageVersion('oldversion123456');

        $persisted = [];
        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())
            ->method('persist')
            ->willReturnCallback(static function (object $entity) use (&$persisted): void {
                $persisted[] = $entity;
            });
        $em->expects(self::once())->method('flush');

        $controller = $this->makeController($user, $project, true, $em, true, true, $storage);
        $request = new Request([], [], [], [], ['file' => $this->createSquarePngUpload()]);

        $response = $controller->upload(25, $request);

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        self::assertNull($storage->resolveAbsolutePath($oldPath, 12));
        self::assertInstanceOf(ProjectImageAuditLog::class, $persisted[0]);
        self::assertSame(ProjectImageAuditLog::ACTION_REPLACE, $persisted[0]->getAction());
    }

    public function testDeleteClearsImageDeletesFileAndRecordsRemoveAuditLog(): void
    {
        $user = $this->makeUser(7);
        $project = $this->makeProject(25, 12);
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $oldPath = $storage->store(12, 'old-bytes');
        $project->setImagePath($oldPath);
        $project->setImageVersion('oldversion123456');

        $persisted = [];
        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())
            ->method('persist')
            ->willReturnCallback(static function (object $entity) use (&$persisted): void {
                $persisted[] = $entity;
            });
        $em->expects(self::once())->method('flush');

        $controller = $this->makeController($user, $project, true, $em, true, true, $storage);
        $response = $controller->delete(25);

        self::assertSame(Response::HTTP_NO_CONTENT, $response->getStatusCode());
        self::assertNull($project->getImagePath());
        self::assertNull($project->getImageVersion());
        self::assertNull($storage->resolveAbsolutePath($oldPath, 12));
        self::assertInstanceOf(ProjectImageAuditLog::class, $persisted[0]);
        self::assertSame(ProjectImageAuditLog::ACTION_REMOVE, $persisted[0]->getAction());
    }

    public function testUploadDeniesNonAdminOrNonProductOwnerMember(): void
    {
        $user = $this->makeUser(7);
        $project = $this->makeProject(25, 12);
        $em = $this->createStub(EntityManagerInterface::class);
        $controller = $this->makeController($user, $project, false, $em, true, true);

        $this->expectException(AccessDeniedHttpException::class);
        $controller->upload(25, new Request());
    }

    public function testUploadReturnsTooManyRequestsWhenUserRateLimited(): void
    {
        $user = $this->makeUser(7);
        $project = $this->makeProject(25, 12);
        $em = $this->createStub(EntityManagerInterface::class);
        $controller = $this->makeController($user, $project, true, $em, false, true);

        $this->expectException(TooManyRequestsHttpException::class);
        $controller->upload(25, new Request());
    }

    public function testUploadReturnsTooManyRequestsWhenProjectRateLimited(): void
    {
        $user = $this->makeUser(7);
        $project = $this->makeProject(25, 12);
        $em = $this->createStub(EntityManagerInterface::class);
        $controller = $this->makeController($user, $project, true, $em, true, false);

        $this->expectException(TooManyRequestsHttpException::class);
        $controller->upload(25, new Request());
    }

    private function makeController(
        User $user,
        Project $project,
        bool $isAdmin,
        EntityManagerInterface $em,
        bool $userAllowed,
        bool $projectAllowed,
        ?ProjectImageStorage $storage = null,
    ): ProjectImageController {
        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturnMap([[25, $project]]);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($user);
        $security->method('isGranted')->willReturnMap([[ProjectVoter::ADMIN, $project, $isAdmin]]);

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{}');

        $publisher = $this->createStub(MercureTopicPublisherInterface::class);

        $storage ??= new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));

        return new ProjectImageController(
            projectRepository: $projectRepo,
            entityManager: $em,
            imageProcessor: new ProjectImageProcessor(),
            imageStorage: $storage,
            security: $security,
            mercurePublisher: $publisher,
            serializer: $serializer,
            userRateLimiter: $this->makeLimiterFactory($userAllowed),
            projectRateLimiter: $this->makeLimiterFactory($projectAllowed),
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

    private function makeProject(int $projectId, int $orgId): Project
    {
        $org = new Organization();
        $org->setName('Acme');
        $orgRef = new ReflectionProperty(Organization::class, 'id');
        $orgRef->setValue($org, $orgId);

        $project = new Project();
        $project->setName('Web Platform');
        $project->setOrganization($org);
        $projectRef = new ReflectionProperty(Project::class, 'id');
        $projectRef->setValue($project, $projectId);
        return $project;
    }

    private function createSquarePngUpload(): UploadedFile
    {
        $img = imagecreatetruecolor(100, 100);
        self::assertInstanceOf(\GdImage::class, $img);
        $path = $this->tempDir . '/upload_' . bin2hex(random_bytes(4)) . '.png';
        imagepng($img, $path);

        return new UploadedFile($path, 'logo.png', 'image/png', null, true);
    }

    private function removeDirectory(string $dir): void
    {
        if (!is_dir($dir)) {
            return;
        }
        $entries = scandir($dir) ?: [];
        foreach ($entries as $entry) {
            if ($entry === '.' || $entry === '..') {
                continue;
            }
            $path = $dir . '/' . $entry;
            if (is_dir($path)) {
                $this->removeDirectory($path);
            } else {
                @unlink($path);
            }
        }
        @rmdir($dir);
    }
}
