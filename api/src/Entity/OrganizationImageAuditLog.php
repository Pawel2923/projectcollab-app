<?php

declare(strict_types=1);

namespace App\Entity;

use App\Repository\OrganizationImageAuditLogRepository;
use App\Util\UtcDateTime;
use DateTimeImmutable;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: OrganizationImageAuditLogRepository::class)]
#[ORM\HasLifecycleCallbacks]
class OrganizationImageAuditLog
{
    public const string ACTION_UPLOAD = 'upload';
    public const string ACTION_REPLACE = 'replace';
    public const string ACTION_REMOVE = 'remove';

    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\Column]
    private int $userId;

    #[ORM\Column]
    private int $organizationId;

    #[ORM\Column(length: 16)]
    private string $action;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private ?DateTimeImmutable $occurredAt = null;

    public function __construct(int $userId, int $organizationId, string $action)
    {
        $this->userId = $userId;
        $this->organizationId = $organizationId;
        $this->action = $action;
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getUserId(): int
    {
        return $this->userId;
    }

    public function getOrganizationId(): int
    {
        return $this->organizationId;
    }

    public function getAction(): string
    {
        return $this->action;
    }

    public function getOccurredAt(): ?DateTimeImmutable
    {
        return $this->occurredAt;
    }

    #[ORM\PrePersist]
    public function setOccurredAt(): void
    {
        if ($this->occurredAt === null) {
            $this->occurredAt = UtcDateTime::now();
        }
    }
}
