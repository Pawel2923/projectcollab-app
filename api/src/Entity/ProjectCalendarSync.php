<?php

namespace App\Entity;

use App\Enum\CalendarSyncScopeEnum;
use App\Enum\CalendarSyncStatusEnum;
use App\Repository\ProjectCalendarSyncRepository;
use App\Util\UtcDateTime;
use DateTimeImmutable;
use DateTimeInterface;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: ProjectCalendarSyncRepository::class)]
#[ORM\Table(name: 'project_calendar_sync')]
#[ORM\UniqueConstraint(name: 'UNIQ_PROJECT_USER_PROVIDER', fields: ['project', 'user', 'provider'])]
#[ORM\Index(name: 'IDX_PROJECT_CALENDAR_AUTO_SYNC', fields: ['project', 'autoSyncEnabled'])]
class ProjectCalendarSync
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?User $user = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?Project $project = null;

    #[ORM\ManyToOne(inversedBy: 'projectCalendarSyncs')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?UserOAuth $userOAuth = null;

    #[ORM\Column(length: 50)]
    private string $provider = '';

    #[ORM\Column(options: ['default' => false])]
    private bool $autoSyncEnabled = false;

    #[ORM\Column(type: 'string', length: 32, enumType: CalendarSyncScopeEnum::class)]
    private CalendarSyncScopeEnum $scope = CalendarSyncScopeEnum::ALL_ISSUES;

    #[ORM\Column(type: 'string', length: 32, enumType: CalendarSyncStatusEnum::class)]
    private CalendarSyncStatusEnum $syncStatus = CalendarSyncStatusEnum::IDLE;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $lastSyncedAt = null;

    #[ORM\Column(options: ['default' => 0])]
    private int $lastSyncedCount = 0;

    #[ORM\Column(length: 100, nullable: true)]
    private ?string $lastErrorCode = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    private DateTimeImmutable $updatedAt;

    public function __construct()
    {
        $this->updatedAt = UtcDateTime::now();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getUser(): ?User
    {
        return $this->user;
    }

    public function setUser(User $user): static
    {
        $this->user = $user;

        return $this;
    }

    public function getProject(): ?Project
    {
        return $this->project;
    }

    public function setProject(Project $project): static
    {
        $this->project = $project;

        return $this;
    }

    public function getUserOAuth(): ?UserOAuth
    {
        return $this->userOAuth;
    }

    public function setUserOAuth(UserOAuth $userOAuth): static
    {
        $this->userOAuth = $userOAuth;

        return $this;
    }

    public function getProvider(): string
    {
        return $this->provider;
    }

    public function setProvider(string $provider): static
    {
        $this->provider = $provider;

        return $this;
    }

    public function isAutoSyncEnabled(): bool
    {
        return $this->autoSyncEnabled;
    }

    public function setAutoSyncEnabled(bool $autoSyncEnabled): static
    {
        $this->autoSyncEnabled = $autoSyncEnabled;
        $this->touch();

        return $this;
    }

    public function getScope(): CalendarSyncScopeEnum
    {
        return $this->scope;
    }

    public function setScope(CalendarSyncScopeEnum $scope): static
    {
        $this->scope = $scope;
        $this->touch();

        return $this;
    }

    public function getSyncStatus(): CalendarSyncStatusEnum
    {
        return $this->syncStatus;
    }

    public function setSyncStatus(CalendarSyncStatusEnum $syncStatus): static
    {
        $this->syncStatus = $syncStatus;
        $this->touch();

        return $this;
    }

    public function getLastSyncedAt(): ?DateTimeImmutable
    {
        return $this->lastSyncedAt;
    }

    public function setLastSyncedAt(?DateTimeInterface $lastSyncedAt): static
    {
        $this->lastSyncedAt = UtcDateTime::nullable($lastSyncedAt);
        $this->touch();

        return $this;
    }

    public function getLastSyncedCount(): int
    {
        return $this->lastSyncedCount;
    }

    public function setLastSyncedCount(int $lastSyncedCount): static
    {
        $this->lastSyncedCount = max(0, $lastSyncedCount);
        $this->touch();

        return $this;
    }

    public function getLastErrorCode(): ?string
    {
        return $this->lastErrorCode;
    }

    public function setLastErrorCode(?string $lastErrorCode): static
    {
        $this->lastErrorCode = $lastErrorCode !== null ? mb_substr($lastErrorCode, 0, 100) : null;
        $this->touch();

        return $this;
    }

    public function getUpdatedAt(): DateTimeImmutable
    {
        return $this->updatedAt;
    }

    public function touch(): static
    {
        $this->updatedAt = UtcDateTime::now();

        return $this;
    }
}
