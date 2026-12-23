<?php

namespace App\Tests\Service\Account;

use App\Entity\ChatMember;
use App\Entity\Issue;
use App\Entity\OrganizationMember;
use App\Entity\ProjectMember;
use App\Entity\RefreshToken;
use App\Entity\ResetPasswordRequest;
use App\Entity\User;
use App\Entity\UserOAuth;
use App\Service\Account\UserErasureService;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\EntityRepository;
use PHPUnit\Framework\TestCase;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

final class UserErasureServiceTest extends TestCase
{
    public function testEraseAnonymizesUserAndRemovesCredentialsMembershipsAndTokens(): void
    {
        $user = new User();
        $user->setEmail('alice@example.com');
        $user->setUsername('Alice');
        $user->setRoles(['ROLE_USER']);
        $user->setIsVerified(true);

        $issue = new Issue();
        $issue->addAssignee($user);
        $user->addIssue($issue);

        $refreshToken = $this->createStub(RefreshToken::class);
        $resetRequest = $this->createStub(ResetPasswordRequest::class);
        $oauthAccount = $this->createStub(UserOAuth::class);
        $chatMember = $this->createStub(ChatMember::class);
        $projectMember = $this->createStub(ProjectMember::class);
        $orgMember = $this->createStub(OrganizationMember::class);

        $removedEntities = [];

        $em = $this->createStub(EntityManagerInterface::class);
        $em->method('wrapInTransaction')->willReturnCallback(static fn (callable $fn) => $fn($em));
        $em->method('remove')->willReturnCallback(static function (object $entity) use (&$removedEntities): void {
            $removedEntities[] = $entity;
        });

        $repoMap = [
            RefreshToken::class => [$refreshToken],
            ResetPasswordRequest::class => [$resetRequest],
            UserOAuth::class => [$oauthAccount],
            ChatMember::class => [$chatMember],
            ProjectMember::class => [$projectMember],
            OrganizationMember::class => [$orgMember],
        ];

        $em->method('getRepository')->willReturnCallback(function (string $class) use ($repoMap) {
            $repo = $this->createStub(EntityRepository::class);
            $repo->method('findBy')->willReturn($repoMap[$class] ?? []);
            return $repo;
        });

        $hasher = $this->createStub(UserPasswordHasherInterface::class);
        $hasher->method('hashPassword')->willReturn('hashed-random-password');

        $service = new UserErasureService($em, $hasher);
        $service->erase($user);

        self::assertSame(UserErasureService::ANONYMIZED_USERNAME, $user->getUsername());
        self::assertStringEndsWith('@anonymized.invalid', (string) $user->getEmail());
        self::assertStringNotContainsString('alice', (string) $user->getEmail());
        self::assertSame('hashed-random-password', $user->getPassword());
        self::assertFalse($user->isVerified());
        self::assertTrue($user->isDeleted());
        self::assertContains('ROLE_DELETED', $user->getRoles());
        self::assertCount(0, $issue->getAssignees());

        self::assertContains($refreshToken, $removedEntities);
        self::assertContains($resetRequest, $removedEntities);
        self::assertContains($oauthAccount, $removedEntities);
        self::assertContains($chatMember, $removedEntities);
        self::assertContains($projectMember, $removedEntities);
        self::assertContains($orgMember, $removedEntities);
    }
}
