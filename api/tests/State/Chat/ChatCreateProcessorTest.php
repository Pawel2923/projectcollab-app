<?php

declare(strict_types=1);

namespace App\Tests\State\Chat;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Post;
use App\Entity\Chat;
use App\Entity\Issue;
use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\Project;
use App\Entity\Sprint;
use App\Entity\User;
use App\Repository\ChatMemberRepository;
use App\Repository\ChatRoleRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\ProjectMemberRepository;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\RoleCacheService;
use App\State\Chat\ChatCreateProcessor;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\Persistence\ManagerRegistry;
use Doctrine\Persistence\ObjectManager;
use PHPUnit\Framework\TestCase;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;
use Symfony\Component\Serializer\SerializerInterface;

final class ChatCreateProcessorTest extends TestCase
{
    public function testRejectsProjectFromDifferentOrganization(): void
    {
        $orgA = $this->createOrganization(1);
        $orgB = $this->createOrganization(2);
        $foreignProject = $this->createProject(10, $orgB);

        $chat = (new Chat())
            ->setName('Cross-org chat')
            ->setType(Chat::TYPE_GROUP)
            ->setOrganization($orgA)
            ->setProject($foreignProject);

        $processor = $this->createProcessor($orgA);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Project must belong to the chat organization.');
        $processor->process($chat, new Post());
    }

    public function testRejectsIssueFromDifferentOrganization(): void
    {
        $orgA = $this->createOrganization(1);
        $orgB = $this->createOrganization(2);
        $foreignProject = $this->createProject(10, $orgB);
        $foreignIssue = (new Issue())->setTitle('Foreign')->setProject($foreignProject);

        $chat = (new Chat())
            ->setName('Cross-org issue chat')
            ->setType(Chat::TYPE_GROUP)
            ->setOrganization($orgA)
            ->setIssue($foreignIssue);

        $processor = $this->createProcessor($orgA);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Issue must belong to the chat organization.');
        $processor->process($chat, new Post());
    }

    public function testRejectsSprintFromDifferentOrganization(): void
    {
        $orgA = $this->createOrganization(1);
        $orgB = $this->createOrganization(2);
        $foreignProject = $this->createProject(10, $orgB);
        $foreignSprint = (new Sprint())->setName('Sprint B')->setProject($foreignProject);

        $chat = (new Chat())
            ->setName('Cross-org sprint chat')
            ->setType(Chat::TYPE_GROUP)
            ->setOrganization($orgA)
            ->setSprint($foreignSprint);

        $processor = $this->createProcessor($orgA);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Sprint must belong to the chat organization.');
        $processor->process($chat, new Post());
    }

    private function createProcessor(Organization $org): ChatCreateProcessor
    {
        $user = (new User())->setEmail('member@example.com');
        (new ReflectionProperty($user, 'id'))->setValue($user, 5);

        $orgMember = (new OrganizationMember())
            ->setOrganization($org)
            ->setMember($user)
            ->setIsBlocked(false);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($user);
        $security->method('isGranted')->willReturn(true);

        $orgMemberRepo = $this->createStub(OrganizationMemberRepository::class);
        $orgMemberRepo->method('findOneBy')->willReturn($orgMember);

        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($this->createStub(ObjectManager::class));

        $roleCache = new RoleCacheService(
            new ArrayAdapter(),
            $orgMemberRepo,
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class),
        );

        return new ChatCreateProcessor(
            $security,
            $this->createStub(EntityManagerInterface::class),
            $this->createStub(ChatRoleRepository::class),
            $orgMemberRepo,
            new PersistProcessor($managerRegistry),
            $roleCache,
            $this->createStub(MercureTopicPublisherInterface::class),
            $this->createStub(SerializerInterface::class),
        );
    }

    private function createOrganization(int $id): Organization
    {
        $org = (new Organization())->setName("Org $id");
        (new ReflectionProperty($org, 'id'))->setValue($org, $id);

        return $org;
    }

    private function createProject(int $id, Organization $org): Project
    {
        $project = (new Project())->setName("Proj $id")->setOrganization($org);
        (new ReflectionProperty($project, 'id'))->setValue($project, $id);

        return $project;
    }
}
