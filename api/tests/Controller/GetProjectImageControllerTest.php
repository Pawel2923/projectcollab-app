<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\GetProjectImageController;
use App\Entity\Organization;
use App\Entity\Project;
use App\Entity\User;
use App\Repository\ProjectRepository;
use App\Security\Voter\ProjectVoter;
use App\Service\Project\ProjectImageStorage;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class GetProjectImageControllerTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . '/project_image_get_test_' . bin2hex(random_bytes(6));
        mkdir($this->tempDir, 0750, true);
    }

    protected function tearDown(): void
    {
        $this->removeDirectory($this->tempDir);
    }

    public function testServesImageWithRequiredSecurityAndCacheHeaders(): void
    {
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $relativePath = $storage->store(12, 'webp-bytes');
        $project = $this->makeProject(25, 12, $relativePath, 'abcdef0123456789');

        $controller = $this->makeController($project, true, $storage, new User());
        $response = $controller->getProjectImage(25, new Request());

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
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $relativePath = $storage->store(12, 'webp-bytes');
        $project = $this->makeProject(25, 12, $relativePath, 'abcdef0123456789');

        $controller = $this->makeController($project, true, $storage, new User());
        $request = new Request();
        $request->headers->set('If-None-Match', '"abcdef0123456789"');

        $response = $controller->getProjectImage(25, $request);

        self::assertSame(Response::HTTP_NOT_MODIFIED, $response->getStatusCode());
    }

    public function testDeniesUnauthenticatedRequests(): void
    {
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $relativePath = $storage->store(12, 'webp-bytes');
        $project = $this->makeProject(25, 12, $relativePath, 'abcdef0123456789');

        $controller = $this->makeController($project, true, $storage, null);

        $this->expectException(AccessDeniedHttpException::class);
        $controller->getProjectImage(25, new Request());
    }

    public function testReturns404ForNonMemberWithoutLeakingExistence(): void
    {
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $relativePath = $storage->store(12, 'webp-bytes');
        $project = $this->makeProject(25, 12, $relativePath, 'abcdef0123456789');

        $controller = $this->makeController($project, false, $storage, new User());

        $this->expectException(NotFoundHttpException::class);
        $controller->getProjectImage(25, new Request());
    }

    public function testReturns404ForArchivedProject(): void
    {
        $storage = new ProjectImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $relativePath = $storage->store(12, 'webp-bytes');
        $project = $this->makeProject(25, 12, $relativePath, 'abcdef0123456789');
        $project->setIsArchived(true);

        $controller = $this->makeController($project, true, $storage, new User());

        $this->expectException(NotFoundHttpException::class);
        $controller->getProjectImage(25, new Request());
    }

    private function makeController(
        Project $project,
        bool $canView,
        ProjectImageStorage $storage,
        ?User $user,
    ): GetProjectImageController {
        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturnMap([[25, $project]]);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($user);
        $security->method('isGranted')->willReturnMap([[ProjectVoter::VIEW, $project, $canView]]);

        return new GetProjectImageController(
            projectRepository: $projectRepo,
            imageStorage: $storage,
            security: $security,
        );
    }

    private function makeProject(int $projectId, int $orgId, string $imagePath, string $imageVersion): Project
    {
        $org = new Organization();
        $org->setName('Acme');
        $orgRef = new ReflectionProperty(Organization::class, 'id');
        $orgRef->setValue($org, $orgId);

        $project = new Project();
        $project->setName('Web Platform');
        $project->setOrganization($org);
        $project->setImagePath($imagePath);
        $project->setImageVersion($imageVersion);
        $projectRef = new ReflectionProperty(Project::class, 'id');
        $projectRef->setValue($project, $projectId);
        return $project;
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
