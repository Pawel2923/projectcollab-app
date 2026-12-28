<?php

declare(strict_types=1);

namespace App\Tests\Doctrine;

use ApiPlatform\Doctrine\Orm\Util\QueryNameGenerator;
use App\Doctrine\Extension\CurrentUserExtension;
use App\Entity\Chat;
use App\Entity\Comment;
use App\Entity\Message;
use App\Entity\Organization;
use App\Entity\Project;
use App\Entity\Tag;
use App\Entity\User;
use App\Repository\ChatMemberRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\ProjectMemberRepository;
use App\Service\Mercure\MercureRecipientResolver;
use App\Service\RoleCacheService;
use Doctrine\ORM\EntityManagerInterface;
use ReflectionProperty;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Cache\Adapter\ArrayAdapter;

final class CurrentUserExtensionAndMercureDqlTest extends KernelTestCase
{
    public function testCurrentUserExtensionGeneratesValidSqlForProjectTagChatMessageAndComment(): void
    {
        self::bootKernel();

        /** @var EntityManagerInterface $em */
        $em = self::getContainer()->get(EntityManagerInterface::class);

        $user = (new User())->setEmail('dql@example.com');
        (new ReflectionProperty($user, 'id'))->setValue($user, 1);

        $security = $this->createStub(Security::class);
        $security->method('isGranted')->willReturn(false);
        $security->method('getUser')->willReturn($user);

        $roleCache = new RoleCacheService(
            new ArrayAdapter(),
            $this->createStub(OrganizationMemberRepository::class),
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class),
        );

        $extension = new CurrentUserExtension($security, $roleCache);
        $qng = new QueryNameGenerator();

        foreach ([Project::class, Tag::class, Chat::class, Message::class, Comment::class] as $entityClass) {
            $qb = $em->createQueryBuilder()->select('o')->from($entityClass, 'o');
            $extension->applyToCollection($qb, $qng, $entityClass);
            $sql = $qb->getQuery()->getSQL();
            self::assertNotEmpty($sql, "Expected valid SQL for $entityClass");
            self::assertStringContainsString('is_blocked', $sql, "Expected org-blocked check in SQL for $entityClass");
        }
    }

    public function testMercureRecipientResolverExecutesValidQueries(): void
    {
        self::bootKernel();

        /** @var EntityManagerInterface $em */
        $em = self::getContainer()->get(EntityManagerInterface::class);
        $resolver = new MercureRecipientResolver($em);

        $org = (new Organization())->setName('Nonexistent');
        (new ReflectionProperty($org, 'id'))->setValue($org, 999999);

        $project = (new Project())->setName('Nonexistent')->setOrganization($org);
        (new ReflectionProperty($project, 'id'))->setValue($project, 999999);

        $chat = (new Chat())->setName('Nonexistent')->setOrganization($org);
        (new ReflectionProperty($chat, 'id'))->setValue($chat, 999999);

        self::assertSame([42], $resolver->resolveOrganizationRecipientIds($org, [42]));
        self::assertSame([42], $resolver->resolveProjectRecipientIds($project, [42]));
        self::assertSame([42], $resolver->resolveChatRecipientIds($chat, [42]));
    }
}
