<?php

namespace App\Entity;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\NotExposed;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\DTO\OrganizationInvitation\CreateOrganizationInvitationInput;
use App\Repository\OrganizationInvitationRepository;
use App\State\OrganizationInvitation\OrganizationInvitationCollectionProvider;
use App\State\OrganizationInvitation\OrganizationInvitationCreateProcessor;
use App\State\OrganizationInvitation\OrganizationInvitationRevokeProcessor;
use App\Util\UtcDateTime;
use DateTimeImmutable;
use DateTimeInterface;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

#[ORM\Entity(repositoryClass: OrganizationInvitationRepository::class)]
#[ORM\UniqueConstraint(name: 'UNIQ_ORG_INVITATION_CODE', fields: ['code'])]
#[ORM\Index(name: 'IDX_ORG_INVITATION_ACTIVE', fields: ['organization', 'isRevoked'])]
#[ORM\HasLifecycleCallbacks]
#[ApiResource(
    operations: [
        new NotExposed(
            uriTemplate: '/organization_invitations/{id}',
            requirements: ['id' => '\\d+'],
        ),
        new GetCollection(
            uriTemplate: '/organization_invitations',
            paginationEnabled: false,
            security: "is_granted('ROLE_USER')",
            provider: OrganizationInvitationCollectionProvider::class,
            parameters: [
                'organizationId' => new QueryParameter(
                    schema: ['type' => 'integer'],
                    description: 'Organization ID whose active invitations should be listed',
                    required: true,
                ),
            ],
        ),
        new Post(
            uriTemplate: '/organization_invitations',
            denormalizationContext: ['groups' => ['organizationInvitation:create']],
            security: "is_granted('ROLE_USER')",
            input: CreateOrganizationInvitationInput::class,
            processor: OrganizationInvitationCreateProcessor::class,
        ),
        new Delete(
            uriTemplate: '/organization_invitations/{id}',
            requirements: ['id' => '\\d+'],
            security: "is_granted('ORGANIZATION_ADMIN', object.getOrganization())",
            processor: OrganizationInvitationRevokeProcessor::class,
        ),
    ],
    normalizationContext: ['groups' => ['organizationInvitation:read']],
)]
class OrganizationInvitation
{
    public const string STATUS_VALID = 'valid';
    public const string STATUS_EXPIRED = 'expired';
    public const string STATUS_REVOKED = 'revoked';
    public const string STATUS_MAX_USES_REACHED = 'max_uses_reached';

    public const string ERROR_CODE_REVOKED = 'INVITATION_REVOKED';
    public const string ERROR_CODE_EXPIRED = 'INVITATION_EXPIRED';
    public const string ERROR_CODE_MAX_USES_REACHED = 'INVITATION_MAX_USES_REACHED';
    public const string ERROR_CODE_ALREADY_MEMBER = 'ALREADY_ORGANIZATION_MEMBER';
    public const string ERROR_CODE_MEMBER_BLOCKED = 'MEMBER_BLOCKED';

    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    #[Groups(['organizationInvitation:read'])]
    private ?int $id = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?Organization $organization = null;

    #[ORM\Column(length: 32)]
    #[Groups(['organizationInvitation:read'])]
    private string $code = '';

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    private ?User $createdBy = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['organizationInvitation:read'])]
    private ?DateTimeImmutable $createdAt = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['organizationInvitation:read'])]
    private ?DateTimeImmutable $expiresAt = null;

    #[ORM\Column(nullable: true)]
    #[Groups(['organizationInvitation:read'])]
    private ?int $maxUses = null;

    #[ORM\Column(options: ['default' => 0])]
    #[Groups(['organizationInvitation:read'])]
    private int $usesCount = 0;

    #[ORM\Column(options: ['default' => false])]
    #[Groups(['organizationInvitation:read'])]
    private bool $isRevoked = false;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getOrganization(): ?Organization
    {
        return $this->organization;
    }

    public function setOrganization(?Organization $organization): static
    {
        $this->organization = $organization;

        return $this;
    }

    #[Groups(['organizationInvitation:read'])]
    public function getOrganizationId(): ?int
    {
        return $this->organization?->getId();
    }

    public function getCode(): string
    {
        return $this->code;
    }

    public function setCode(string $code): static
    {
        $this->code = $code;

        return $this;
    }

    public function getCreatedBy(): ?User
    {
        return $this->createdBy;
    }

    public function setCreatedBy(?User $createdBy): static
    {
        $this->createdBy = $createdBy;

        return $this;
    }

    public function getCreatedAt(): ?DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function setCreatedAt(DateTimeInterface $createdAt): static
    {
        $this->createdAt = UtcDateTime::immutable($createdAt);

        return $this;
    }

    #[ORM\PrePersist]
    public function initializeCreatedAt(): void
    {
        if ($this->createdAt === null) {
            $this->createdAt = UtcDateTime::now();
        }
    }

    public function getExpiresAt(): ?DateTimeImmutable
    {
        return $this->expiresAt;
    }

    public function setExpiresAt(?DateTimeInterface $expiresAt): static
    {
        $this->expiresAt = UtcDateTime::nullable($expiresAt);

        return $this;
    }

    public function getMaxUses(): ?int
    {
        return $this->maxUses;
    }

    public function setMaxUses(?int $maxUses): static
    {
        $this->maxUses = $maxUses;

        return $this;
    }

    public function getUsesCount(): int
    {
        return $this->usesCount;
    }

    public function setUsesCount(int $usesCount): static
    {
        $this->usesCount = $usesCount;

        return $this;
    }

    public function incrementUsesCount(): static
    {
        ++$this->usesCount;

        return $this;
    }

    public function isRevoked(): bool
    {
        return $this->isRevoked;
    }

    public function setIsRevoked(bool $isRevoked): static
    {
        $this->isRevoked = $isRevoked;

        return $this;
    }

    public function revoke(): static
    {
        $this->isRevoked = true;

        return $this;
    }

    public function isExpired(?DateTimeInterface $now = null): bool
    {
        $utcNow = $now === null ? UtcDateTime::now() : UtcDateTime::immutable($now);

        return $this->expiresAt !== null && $this->expiresAt <= $utcNow;
    }

    public function hasReachedMaxUses(): bool
    {
        return $this->maxUses !== null && $this->usesCount >= $this->maxUses;
    }

    public function resolveStatus(?DateTimeInterface $now = null): string
    {
        $utcNow = $now === null ? UtcDateTime::now() : UtcDateTime::immutable($now);

        if ($this->isRevoked) {
            return self::STATUS_REVOKED;
        }

        if ($this->isExpired($utcNow)) {
            return self::STATUS_EXPIRED;
        }

        if ($this->hasReachedMaxUses()) {
            return self::STATUS_MAX_USES_REACHED;
        }

        return self::STATUS_VALID;
    }

    public function isUsable(?DateTimeInterface $now = null): bool
    {
        if ($this->organization?->isArchived()) {
            return false;
        }

        return $this->resolveStatus($now) === self::STATUS_VALID;
    }
}
