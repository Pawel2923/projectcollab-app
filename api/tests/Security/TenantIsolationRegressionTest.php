<?php

declare(strict_types=1);

namespace App\Tests\Security;

use App\Entity\Chat;
use App\Entity\ChatMember;
use App\Entity\ChatRole;
use App\Entity\Comment;
use App\Entity\Issue;
use App\Entity\IssueStatus;
use App\Entity\IssueType;
use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\OrganizationRole;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\ProjectRole;
use App\Entity\Resolution;
use App\Entity\Sprint;
use App\Entity\Tag;
use App\Entity\User;
use App\Listener\RoleChangeListener;
use App\Repository\ChatMemberRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\ProjectMemberRepository;
use App\Security\AssociationChecker\ChatAssociationChecker;
use App\Security\AssociationChecker\OrganizationAssociationChecker;
use App\Security\AssociationChecker\ProjectAssociationChecker;
use App\Security\RoleHierarchy;
use App\Security\Voter\ChatVoter;
use App\Security\Voter\CommentVoter;
use App\Security\Voter\IssueVoter;
use App\Security\Voter\ProjectVoter;
use App\Security\Voter\SprintVoter;
use App\Service\RoleCacheService;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Event\OnFlushEventArgs;
use Doctrine\ORM\Event\PostFlushEventArgs;
use Doctrine\ORM\UnitOfWork;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Authorization\Voter\VoterInterface;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Contracts\Cache\CacheInterface;

final class TenantIsolationRegressionTest extends TestCase
{
    public function testOrganizationUpdateGroupExcludesChildRelations(): void
    {
        foreach (['projects', 'chats', 'organizationMembers'] as $propertyName) {
            $groups = $this->readPropertyGroups(Organization::class, $propertyName);
            self::assertNotContains('organization:update', $groups, "Organization::\$$propertyName must not be mass-assignable on PATCH.");
        }
    }

    public function testChatUpdateGroupAllowsOnlyNameAndIsArchived(): void
    {
        self::assertContains('chat:update', $this->readPropertyGroups(Chat::class, 'name'));
        self::assertContains('chat:update', $this->readPropertyGroups(Chat::class, 'isArchived'));

        foreach (['type', 'organization', 'project', 'issue', 'sprint', 'chatMembers', 'messages'] as $propertyName) {
            self::assertNotContains('chat:update', $this->readPropertyGroups(Chat::class, $propertyName));
        }
    }

    public function testProjectMetadataUpdateGroupsExcludeProjectRelationAndIssueUpdate(): void
    {
        foreach ([
            [IssueStatus::class, 'issueStatus:update'],
            [IssueType::class, 'issueType:update'],
            [Resolution::class, 'resolution:update'],
            [Tag::class, 'tag:update'],
        ] as [$class, $updateGroup]) {
            self::assertNotContains($updateGroup, $this->readPropertyGroups($class, 'project'));
        }

        self::assertNotContains('issue:update', $this->readPropertyGroups(IssueStatus::class, 'value'));
        self::assertNotContains('issue:update', $this->readPropertyGroups(IssueType::class, 'value'));
        self::assertNotContains('tag:read', $this->readPropertyGroups(Tag::class, 'issueTags'));
    }

    public function testOrganizationBlockedUserIsDeniedAcrossProjectIssueSprintCommentAndChatVoters(): void
    {
        $user = (new User())->setEmail('blocked@example.com');
        (new ReflectionProperty($user, 'id'))->setValue($user, 77);

        $org = (new Organization())->setName('Acme');
        (new ReflectionProperty($org, 'id'))->setValue($org, 1);

        $blockedOrgMember = (new OrganizationMember())
            ->setOrganization($org)
            ->setMember($user)
            ->setRole((new OrganizationRole())->setValue('ADMIN'))
            ->setIsBlocked(true);
        $org->addOrganizationMember($blockedOrgMember);

        $project = (new Project())->setName('Web')->setOrganization($org);
        (new ReflectionProperty($project, 'id'))->setValue($project, 10);

        $activeProjectMember = (new ProjectMember())
            ->setProject($project)
            ->setMember($user)
            ->setRole((new ProjectRole())->setValue('ADMIN'))
            ->setIsBlocked(false);
        $project->addProjectMember($activeProjectMember);

        $issue = (new Issue())->setTitle('Bug')->setProject($project);
        (new ReflectionProperty($issue, 'id'))->setValue($issue, 100);
        $sprint = (new Sprint())->setName('Sprint 1')->setProject($project);
        (new ReflectionProperty($sprint, 'id'))->setValue($sprint, 200);
        $comment = (new Comment())->setContent('Hi')->setIssue($issue)->setCommenter($user);
        (new ReflectionProperty($comment, 'id'))->setValue($comment, 300);

        $chat = (new Chat())->setName('General')->setType(Chat::TYPE_GENERAL)->setOrganization($org);
        (new ReflectionProperty($chat, 'id'))->setValue($chat, 400);
        $chatMember = (new ChatMember())->setChat($chat)->setMember($user)->setRole((new ChatRole())->setValue('CREATOR'));
        $chat->addChatMember($chatMember);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(false);

        $token = $this->createStub(TokenInterface::class);
        $token->method('getUser')->willReturn($user);

        $roleHierarchy = new RoleHierarchy();

        $projectVoter = new ProjectVoter(
            $this->createStub(OrganizationAssociationChecker::class),
            $roleHierarchy,
            new NullLogger(),
            $security,
        );
        self::assertSame(VoterInterface::ACCESS_DENIED, $projectVoter->vote($token, $project, [ProjectVoter::VIEW]));

        $projectAssoc = $this->createStub(ProjectAssociationChecker::class);
        $projectAssoc->method('isMemberOf')->willReturn(true);
        $projectAssoc->method('getRoleFromEntity')->willReturn($activeProjectMember->getRole());

        $issueVoter = new IssueVoter($projectAssoc, $roleHierarchy, new NullLogger(), $security);
        self::assertSame(VoterInterface::ACCESS_DENIED, $issueVoter->vote($token, $issue, [IssueVoter::VIEW]));

        $sprintVoter = new SprintVoter($projectAssoc, $roleHierarchy, new NullLogger(), $security);
        self::assertSame(VoterInterface::ACCESS_DENIED, $sprintVoter->vote($token, $sprint, [SprintVoter::VIEW]));

        $commentVoter = new CommentVoter($projectAssoc, $roleHierarchy, new NullLogger(), $security);
        self::assertSame(VoterInterface::ACCESS_DENIED, $commentVoter->vote($token, $comment, [CommentVoter::VIEW]));

        $chatAssoc = $this->createStub(ChatAssociationChecker::class);
        $chatAssoc->method('isMemberOf')->willReturn(true);
        $chatAssoc->method('getRoleFromEntity')->willReturn($chatMember->getRole());

        $chatVoter = new ChatVoter($chatAssoc, $roleHierarchy, new NullLogger(), $security);
        self::assertSame(VoterInterface::ACCESS_DENIED, $chatVoter->vote($token, $chat, [ChatVoter::VIEW]));
    }

    public function testRoleChangeListenerInvalidatesCacheOnIsBlockedChangeWithoutNestedFlush(): void
    {
        $user = (new User())->setEmail('user@example.com');
        (new ReflectionProperty($user, 'id'))->setValue($user, 55);

        $membership = (new OrganizationMember())
            ->setMember($user)
            ->setIsBlocked(true);

        $uow = $this->createStub(UnitOfWork::class);
        $uow->method('getScheduledEntityUpdates')->willReturn([$membership]);
        $uow->method('getEntityChangeSet')->willReturn(['isBlocked' => [false, true]]);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->method('getUnitOfWork')->willReturn($uow);
        $em->expects(self::never())->method('flush');

        $cache = $this->createMock(CacheInterface::class);
        $cache->expects(self::once())->method('delete')->with('user_memberships_55')->willReturn(true);

        $roleCache = new RoleCacheService(
            $cache,
            $this->createStub(OrganizationMemberRepository::class),
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class),
        );

        $listener = new RoleChangeListener($this->createStub(Security::class), $roleCache);
        $listener->onFlush(new OnFlushEventArgs($em));
        $listener->postFlush(new PostFlushEventArgs($em));
    }

    /**
     * @param class-string $className
     * @return list<string>
     */
    private function readPropertyGroups(string $className, string $propertyName): array
    {
        $property = new ReflectionProperty($className, $propertyName);
        $groups = [];
        foreach ($property->getAttributes(Groups::class) as $attribute) {
            /** @var Groups $instance */
            $instance = $attribute->newInstance();
            $groups = [...$groups, ...$instance->groups];
        }

        return $groups;
    }
}
