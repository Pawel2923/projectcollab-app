<?php

declare(strict_types=1);

namespace App\Tests\State\Report;

use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\State\ProviderInterface;
use App\Entity\Project;
use App\Repository\ProjectRepository;
use App\Security\Voter\ProjectVoter;
use App\State\Report\ReportCollectionProvider;
use PHPUnit\Framework\TestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

final class ReportCollectionProviderTest extends TestCase
{
    public function testThrowsNotFoundWhenProjectDoesNotExist(): void
    {
        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturnMap([[999, null]]);

        $provider = new ReportCollectionProvider(
            $this->createStub(ProviderInterface::class),
            $projectRepo,
            $this->createStub(Security::class),
        );

        $this->expectException(NotFoundHttpException::class);
        $provider->provide(new GetCollection(), ['projectId' => 999]);
    }

    public function testThrowsAccessDeniedWhenUserLacksProjectView(): void
    {
        $project = new Project();
        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturnMap([[7, $project]]);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(false);

        $provider = new ReportCollectionProvider(
            $this->createStub(ProviderInterface::class),
            $projectRepo,
            $security,
        );

        $this->expectException(AccessDeniedException::class);
        $provider->provide(new GetCollection(), ['projectId' => 7]);
    }

    public function testDelegatesToCollectionProviderWhenAuthorized(): void
    {
        $project = new Project();
        $projectRepo = $this->createStub(ProjectRepository::class);
        $projectRepo->method('find')->willReturnMap([[7, $project]]);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturnCallback(
            fn (mixed $attr, mixed $subject = null): bool => $attr === ProjectVoter::VIEW && $subject === $project
        );

        $expected = ['report-1'];
        $inner = $this->createMock(ProviderInterface::class);
        $inner->expects(self::once())->method('provide')->willReturn($expected);

        $provider = new ReportCollectionProvider($inner, $projectRepo, $security);

        self::assertSame($expected, $provider->provide(new GetCollection(), ['projectId' => 7]));
    }
}
