<?php

declare(strict_types=1);

namespace App\Tests\Controller;

use App\Controller\GetOrganizationImageController;
use App\Entity\Organization;
use App\Entity\OrganizationInvitation;
use App\Entity\User;
use App\Repository\OrganizationInvitationRepository;
use App\Repository\OrganizationRepository;
use App\Security\Voter\OrganizationVoter;
use App\Service\Organization\InvitationCodeGenerator;
use App\Service\Organization\OrganizationImageStorage;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class GetOrganizationImageControllerTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir() . '/org_image_get_test_' . bin2hex(random_bytes(6));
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

    public function testServesImageWithRequiredSecurityAndCacheHeaders(): void
    {
        $storage = new OrganizationImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $filename = $storage->store('webp-bytes');
        $org = $this->makeOrganization(12, $filename, 'abcdef0123456789');

        $controller = $this->makeController($org, true, null, $storage);
        $response = $controller->getOrganizationImage(12, new Request());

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
        $storage = new OrganizationImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $filename = $storage->store('webp-bytes');
        $org = $this->makeOrganization(12, $filename, 'abcdef0123456789');

        $controller = $this->makeController($org, true, null, $storage);
        $request = new Request();
        $request->headers->set('If-None-Match', '"abcdef0123456789"');

        $response = $controller->getOrganizationImage(12, $request);

        self::assertSame(Response::HTTP_NOT_MODIFIED, $response->getStatusCode());
    }

    public function testReturns404ForNonMemberWithoutLeakingExistence(): void
    {
        $storage = new OrganizationImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $filename = $storage->store('webp-bytes');
        $org = $this->makeOrganization(12, $filename, 'abcdef0123456789');

        $controller = $this->makeController($org, false, null, $storage);

        $this->expectException(NotFoundHttpException::class);
        $controller->getOrganizationImage(12, new Request());
    }

    public function testServesImageForValidInvitationPreview(): void
    {
        $storage = new OrganizationImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $filename = $storage->store('webp-bytes');
        $org = $this->makeOrganization(12, $filename, 'abcdef0123456789');

        $invitation = new OrganizationInvitation();
        $invitation->setOrganization($org);
        $invitation->setCode('ABCD1234EFGH');

        $controller = $this->makeController($org, false, $invitation, $storage);
        $response = $controller->getInvitationPreviewImage('abcd-1234-efgh', new Request());

        self::assertSame(Response::HTTP_OK, $response->getStatusCode());
        self::assertSame('image/webp', $response->headers->get('Content-Type'));
    }

    public function testRevokesAccessImmediatelyWhenInvitationIsRevoked(): void
    {
        $storage = new OrganizationImageStorage($this->tempDir, $this->createStub(LoggerInterface::class));
        $filename = $storage->store('webp-bytes');
        $org = $this->makeOrganization(12, $filename, 'abcdef0123456789');

        $invitation = new OrganizationInvitation();
        $invitation->setOrganization($org);
        $invitation->setCode('ABCD1234EFGH');
        $invitation->setIsRevoked(true);

        $controller = $this->makeController($org, false, $invitation, $storage);

        $this->expectException(NotFoundHttpException::class);
        $controller->getInvitationPreviewImage('ABCD1234EFGH', new Request());
    }

    private function makeController(
        Organization $org,
        bool $canView,
        ?OrganizationInvitation $invitation,
        OrganizationImageStorage $storage,
    ): GetOrganizationImageController {
        $orgRepo = $this->createStub(OrganizationRepository::class);
        $orgRepo->method('find')->willReturnMap([[12, $org]]);

        $inviteRepo = $this->createStub(OrganizationInvitationRepository::class);
        $inviteRepo->method('findOneByCode')->willReturn($invitation);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn(new User());
        $security->method('isGranted')->willReturnMap([[OrganizationVoter::VIEW, $org, $canView]]);

        return new GetOrganizationImageController(
            organizationRepository: $orgRepo,
            invitationRepository: $inviteRepo,
            codeGenerator: new InvitationCodeGenerator(),
            imageStorage: $storage,
            security: $security,
        );
    }

    private function makeOrganization(int $id, string $imagePath, string $imageVersion): Organization
    {
        $org = new Organization();
        $org->setName('Acme');
        $org->setImagePath($imagePath);
        $org->setImageVersion($imageVersion);
        $ref = new ReflectionProperty(Organization::class, 'id');
        $ref->setValue($org, $id);
        return $org;
    }
}
