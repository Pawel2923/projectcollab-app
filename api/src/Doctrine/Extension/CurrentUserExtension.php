<?php

namespace App\Doctrine\Extension;

use ApiPlatform\Doctrine\Orm\Extension\QueryCollectionExtensionInterface;
use ApiPlatform\Doctrine\Orm\Extension\QueryItemExtensionInterface;
use ApiPlatform\Doctrine\Orm\Util\QueryNameGeneratorInterface;
use ApiPlatform\Metadata\Operation;
use App\Entity\Attachment;
use App\Entity\Chat;
use App\Entity\ChatMember;
use App\Entity\Comment;
use App\Entity\Issue;
use App\Entity\IssueStatus;
use App\Entity\IssueType;
use App\Entity\Message;
use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\Resolution;
use App\Entity\Sprint;
use App\Entity\Tag;
use App\Entity\User;
use App\Service\RoleCacheService;
use Doctrine\ORM\QueryBuilder;
use Psr\Cache\InvalidArgumentException;
use Symfony\Bundle\SecurityBundle\Security;

final readonly class CurrentUserExtension implements QueryCollectionExtensionInterface, QueryItemExtensionInterface
{
    public function __construct(
        private Security         $security,
        private RoleCacheService $roleCacheService,
    )
    {
    }

    /**
     * @throws InvalidArgumentException
     */
    public function applyToCollection(
        QueryBuilder                $queryBuilder,
        QueryNameGeneratorInterface $queryNameGenerator,
        string                      $resourceClass,
        ?Operation                  $operation = null,
        array                       $context = []
    ): void
    {
        $this->addWhere($queryBuilder, $resourceClass);
    }

    /**
     * @throws InvalidArgumentException
     */
    public function applyToItem(
        QueryBuilder                $queryBuilder,
        QueryNameGeneratorInterface $queryNameGenerator,
        string                      $resourceClass, array $identifiers,
        ?Operation                  $operation = null,
        array                       $context = []
    ): void
    {
        $this->addWhere($queryBuilder, $resourceClass);
    }

    /**
     * @throws InvalidArgumentException
     */
    private function addWhere(QueryBuilder $queryBuilder, string $resourceClass): void
    {
        if ($this->security->isGranted('ROLE_ADMIN')) {
            return;
        }

        /** @var User|null $user */
        $user = $this->security->getUser();
        if (!$user instanceof User) {
            return;
        }

        $rootAlias = $queryBuilder->getRootAliases()[0];
        $userId = $user->getId();

        if ($resourceClass === Organization::class) {
            $accessibleOrgIds = $this->getAccessibleOrganizationIds($userId);

            if (empty($accessibleOrgIds)) {
                $queryBuilder->andWhere("$rootAlias.id IS NULL");
            } else {
                $queryBuilder->andWhere("$rootAlias.id IN (:accessibleOrgIds)")
                    ->setParameter('accessibleOrgIds', $accessibleOrgIds);
            }
        }

        if ($resourceClass === OrganizationMember::class) {
            $accessibleOrgIds = $this->getAccessibleOrganizationIds($userId);

            if (empty($accessibleOrgIds)) {
                $queryBuilder->andWhere("$rootAlias.id IS NULL");
            } else {
                $queryBuilder->andWhere("IDENTITY($rootAlias.organization) IN (:accessibleOrgIds)")
                    ->setParameter('accessibleOrgIds', $accessibleOrgIds);
            }
        }

        if ($resourceClass === User::class) {
            $accessibleOrgIds = $this->getAccessibleOrganizationIds($userId);

            if (empty($accessibleOrgIds)) {
                $queryBuilder->andWhere("$rootAlias.id = :currentUser")
                    ->setParameter('currentUser', $userId);
            } else {
                $queryBuilder->andWhere(
                    $queryBuilder->expr()->orX(
                        "$rootAlias.id = :currentUser",
                        "EXISTS (SELECT 1 FROM App\\Entity\\OrganizationMember om_user_ext WHERE om_user_ext.member = $rootAlias AND om_user_ext.isBlocked = :false AND IDENTITY(om_user_ext.organization) IN (:accessibleOrgIds))"
                    )
                )
                    ->setParameter('currentUser', $userId)
                    ->setParameter('false', false)
                    ->setParameter('accessibleOrgIds', $accessibleOrgIds);
            }
        }

        if ($resourceClass === Project::class) {
            $this->applyProjectAccessFilter($queryBuilder, $rootAlias, $userId);
        }

        if (in_array($resourceClass, [
            Issue::class,
            Sprint::class,
            ProjectMember::class,
            IssueStatus::class,
            IssueType::class,
            Resolution::class,
            Tag::class,
        ], true)) {
            $queryBuilder->join("$rootAlias.project", 'p_ext');
            $this->applyProjectAccessFilter($queryBuilder, 'p_ext', $userId);
        }

        if ($resourceClass === Chat::class) {
            $queryBuilder
                ->andWhere(\sprintf(
                    'EXISTS (SELECT 1 FROM %1$s cm_ext WHERE cm_ext.chat = %3$s AND IDENTITY(cm_ext.member) = :currentUser)
                     AND NOT EXISTS (SELECT 1 FROM %2$s om_blk_ext WHERE om_blk_ext.organization = %3$s.organization AND IDENTITY(om_blk_ext.member) = :currentUser AND om_blk_ext.isBlocked = :true)',
                    ChatMember::class,
                    OrganizationMember::class,
                    $rootAlias
                ))
                ->setParameter('currentUser', $userId)
                ->setParameter('true', true);
        }

        if ($resourceClass === Message::class) {
            $queryBuilder
                ->join("$rootAlias.chat", 'c_ext')
                ->andWhere(\sprintf(
                    'EXISTS (SELECT 1 FROM %1$s cm_ext WHERE cm_ext.chat = c_ext AND IDENTITY(cm_ext.member) = :currentUser)
                     AND NOT EXISTS (SELECT 1 FROM %2$s om_blk_ext WHERE om_blk_ext.organization = c_ext.organization AND IDENTITY(om_blk_ext.member) = :currentUser AND om_blk_ext.isBlocked = :true)',
                    ChatMember::class,
                    OrganizationMember::class
                ))
                ->setParameter('currentUser', $userId)
                ->setParameter('true', true);
        }

        if ($resourceClass === Comment::class || $resourceClass === Attachment::class) {
            $queryBuilder
                ->join("$rootAlias.issue", 'i_ext')
                ->join('i_ext.project', 'p_ext');
            $this->applyProjectAccessFilter($queryBuilder, 'p_ext', $userId);
        }
    }

    private function applyProjectAccessFilter(QueryBuilder $queryBuilder, string $projectAlias, int $userId): void
    {
        $queryBuilder
            ->andWhere(\sprintf(
                '((EXISTS (SELECT 1 FROM %1$s pm_ext JOIN pm_ext.role pr_ext WHERE pm_ext.project = %3$s AND IDENTITY(pm_ext.member) = :currentUser AND pm_ext.isBlocked = :false AND pr_ext.value IN (:projectRoles)) AND NOT EXISTS (SELECT 1 FROM %2$s om_blk_ext WHERE om_blk_ext.organization = %3$s.organization AND IDENTITY(om_blk_ext.member) = :currentUser AND om_blk_ext.isBlocked = :true)) OR EXISTS (SELECT 1 FROM %2$s om_ext JOIN om_ext.role orgr_ext WHERE om_ext.organization = %3$s.organization AND IDENTITY(om_ext.member) = :currentUser AND om_ext.isBlocked = :false AND orgr_ext.value IN (:orgAdminRoles)))',
                ProjectMember::class,
                OrganizationMember::class,
                $projectAlias
            ))
            ->setParameter('currentUser', $userId)
            ->setParameter('false', false)
            ->setParameter('true', true)
            ->setParameter('projectRoles', ['ADMIN', 'CREATOR', 'VIEWER', 'EDITOR', 'PRODUCT_OWNER', 'SCRUM_MASTER', 'DEVELOPER', 'MEMBER'])
            ->setParameter('orgAdminRoles', ['ADMIN', 'CREATOR']);
    }

    /**
     * @return list<int>
     * @throws InvalidArgumentException
     */
    private function getAccessibleOrganizationIds(int $userId): array
    {
        $memberships = $this->roleCacheService->getUserMemberships($userId);
        $organizationMemberships = $memberships['organizations'] ?? [];

        return array_values(
            array_map(
                'intval',
                array_keys(array_filter($organizationMemberships, static fn(array $m): bool => !$m['isBlocked']))
            )
        );
    }
}
