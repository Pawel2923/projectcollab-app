<?php

declare(strict_types=1);

namespace App\Tests\Security;

use App\Entity\Comment;
use App\Entity\Issue;
use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\OrganizationRole;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\ProjectRole;
use App\Entity\User;
use App\Repository\ChatMemberRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\ProjectMemberRepository;
use App\Repository\ProjectRoleRepository;
use App\Security\AssociationChecker\ProjectAssociationChecker;
use App\Security\RoleHierarchy;
use App\Security\Voter\CommentVoter;
use App\Service\RoleCacheService;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\VoterInterface;

final class CommentVoterTest extends TestCase
{
    public function testOrganizationAdminCanManageAnyComment(): void
    {
        $voter = $this->createVoter();
        $orgAdmin = $this->createUser(1, 'orgadmin@example.com');
        $author = $this->createUser(2, 'author@example.com');

        $organization = $this->createOrganization(1);
        $organization->addOrganizationMember(
            (new OrganizationMember())
                ->setMember($orgAdmin)
                ->setOrganization($organization)
                ->setRole((new OrganizationRole())->setValue('ADMIN'))
                ->setIsBlocked(false)
        );

        $project = $this->createProject(10, $organization);
        $issue = $this->createIssue(20, $project);
        $comment = $this->createComment(30, $issue, $author);
        $token = $this->createToken($orgAdmin);

        foreach ([CommentVoter::VIEW, CommentVoter::CREATE, CommentVoter::EDIT, CommentVoter::DELETE] as $attr) {
            self::assertSame(VoterInterface::ACCESS_GRANTED, $voter->vote($token, $comment, [$attr]));
        }
    }

    public function testAuthorCanEditAndDeleteOwnCommentButOtherDeveloperCannot(): void
    {
        $voter = $this->createVoter();
        $author = $this->createUser(2, 'author@example.com');
        $otherDev = $this->createUser(3, 'dev@example.com');
        $viewer = $this->createUser(4, 'viewer@example.com');

        $organization = $this->createOrganization(1);
        $project = $this->createProject(10, $organization);
        $project->addProjectMember(
            (new ProjectMember())->setMember($author)->setProject($project)->setRole((new ProjectRole())->setValue('MEMBER'))->setIsBlocked(false)
        );
        $project->addProjectMember(
            (new ProjectMember())->setMember($otherDev)->setProject($project)->setRole((new ProjectRole())->setValue('DEVELOPER'))->setIsBlocked(false)
        );
        $project->addProjectMember(
            (new ProjectMember())->setMember($viewer)->setProject($project)->setRole((new ProjectRole())->setValue('VIEWER'))->setIsBlocked(false)
        );

        $issue = $this->createIssue(20, $project);
        $comment = $this->createComment(30, $issue, $author);

        self::assertSame(VoterInterface::ACCESS_GRANTED, $voter->vote($this->createToken($author), $comment, [CommentVoter::EDIT]));
        self::assertSame(VoterInterface::ACCESS_GRANTED, $voter->vote($this->createToken($author), $comment, [CommentVoter::DELETE]));

        self::assertSame(VoterInterface::ACCESS_DENIED, $voter->vote($this->createToken($otherDev), $comment, [CommentVoter::EDIT]));
        self::assertSame(VoterInterface::ACCESS_DENIED, $voter->vote($this->createToken($otherDev), $comment, [CommentVoter::DELETE]));

        self::assertSame(VoterInterface::ACCESS_DENIED, $voter->vote($this->createToken($viewer), $comment, [CommentVoter::CREATE]));
        self::assertSame(VoterInterface::ACCESS_GRANTED, $voter->vote($this->createToken($viewer), $comment, [CommentVoter::VIEW]));
    }

    private function createVoter(): CommentVoter
    {
        $cache = $this->createStub(\Symfony\Contracts\Cache\CacheInterface::class);
        $cache->method('get')->willReturn([
            'organizations' => [],
            'projects' => [],
            'chats' => [],
        ]);

        $roleCache = new RoleCacheService(
            $cache,
            $this->createStub(OrganizationMemberRepository::class),
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class),
            new NullLogger()
        );

        $checker = new ProjectAssociationChecker(
            $this->createStub(ProjectRoleRepository::class),
            $roleCache,
            new NullLogger()
        );

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(false);

        return new CommentVoter($checker, new RoleHierarchy(), new NullLogger(), $security);
    }

    private function createToken(User $user): TokenInterface
    {
        $token = $this->createStub(TokenInterface::class);
        $token->method('getUser')->willReturn($user);
        return $token;
    }

    private function createUser(int $id, string $email): User
    {
        $user = (new User())->setEmail($email);
        $this->setEntityId($user, $id);
        return $user;
    }

    private function createOrganization(int $id): Organization
    {
        $org = (new Organization())->setName('Org');
        $this->setEntityId($org, $id);
        return $org;
    }

    private function createProject(int $id, Organization $organization): Project
    {
        $project = (new Project())->setName('Proj')->setOrganization($organization);
        $this->setEntityId($project, $id);
        return $project;
    }

    private function createIssue(int $id, Project $project): Issue
    {
        $issue = (new Issue())->setTitle('Test')->setProject($project);
        $this->setEntityId($issue, $id);
        return $issue;
    }

    private function createComment(int $id, Issue $issue, User $commenter): Comment
    {
        $comment = (new Comment())->setContent('Hello')->setIssue($issue)->setCommenter($commenter);
        $this->setEntityId($comment, $id);
        return $comment;
    }

    private function setEntityId(object $entity, int $id): void
    {
        $ref = new ReflectionProperty($entity, 'id');
        $ref->setValue($entity, $id);
    }
}
