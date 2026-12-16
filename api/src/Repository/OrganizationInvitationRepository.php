<?php

namespace App\Repository;

use App\Entity\Organization;
use App\Entity\OrganizationInvitation;
use App\Util\UtcDateTime;
use DateTimeInterface;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\DBAL\LockMode;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<OrganizationInvitation>
 */
class OrganizationInvitationRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, OrganizationInvitation::class);
    }

    /**
     * @return list<OrganizationInvitation>
     */
    public function findActiveByOrganization(
        Organization $organization,
        ?DateTimeInterface $now = null
    ): array {
        $utcNow = $now === null ? UtcDateTime::now() : UtcDateTime::immutable($now);

        /** @var list<OrganizationInvitation> $result */
        $result = $this->createQueryBuilder('i')
            ->andWhere('i.organization = :organization')
            ->andWhere('i.isRevoked = :false')
            ->andWhere('i.expiresAt IS NULL OR i.expiresAt > :now')
            ->andWhere('i.maxUses IS NULL OR i.usesCount < i.maxUses')
            ->setParameter('organization', $organization)
            ->setParameter('false', false)
            ->setParameter('now', $utcNow)
            ->orderBy('i.createdAt', 'DESC')
            ->addOrderBy('i.id', 'DESC')
            ->getQuery()
            ->getResult();

        return $result;
    }

    public function findOneByCode(string $code): ?OrganizationInvitation
    {
        return $this->findOneBy(['code' => $code]);
    }

    public function findOneByCodeForUpdate(string $code): ?OrganizationInvitation
    {
        /** @var OrganizationInvitation|null $invitation */
        $invitation = $this->createQueryBuilder('i')
            ->andWhere('i.code = :code')
            ->setParameter('code', $code)
            ->getQuery()
            ->setLockMode(LockMode::PESSIMISTIC_WRITE)
            ->getOneOrNullResult();

        return $invitation;
    }

    public function revokeAllActiveForOrganization(Organization $organization): void
    {
        $this->getEntityManager()->createQueryBuilder()
            ->update(OrganizationInvitation::class, 'i')
            ->set('i.isRevoked', ':true')
            ->where('i.organization = :organization')
            ->andWhere('i.isRevoked = :false')
            ->setParameter('true', true)
            ->setParameter('false', false)
            ->setParameter('organization', $organization)
            ->getQuery()
            ->execute();
    }
}
