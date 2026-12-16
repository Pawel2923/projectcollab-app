<?php

namespace App\Entity;

use App\Repository\UserOAuthRepository;
use App\Util\UtcDateTime;
use DateTimeImmutable;
use DateTimeInterface;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

#[ORM\Entity(repositoryClass: UserOAuthRepository::class)]
#[ORM\Table(name: 'user_oauth')]
#[ORM\UniqueConstraint(name: 'UNIQ_PROVIDER_ID', fields: ['provider', 'providerId'])]
#[ORM\UniqueConstraint(name: 'UNIQ_PROVIDER_USER', fields: ['provider', 'user'])]
class UserOAuth
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\Column(length: 255)]
    #[Groups(['user:read'])]
    private ?string $provider = null;

    #[ORM\Column(length: 255)]
    private ?string $providerId = null;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $providerEmail = null;

    #[ORM\ManyToOne(inversedBy: 'oauthAccounts')]
    #[ORM\JoinColumn(nullable: false)]
    private ?User $user = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $accessToken = null;

    #[ORM\Column(type: Types::TEXT, nullable: true)]
    private ?string $refreshToken = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $expiresAt = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['user:read'])]
    private ?DateTimeImmutable $lastSyncedAt = null;

    #[ORM\Column(options: ['default' => false])]
    private bool $needsReauth = false;

    #[ORM\Column(length: 500, nullable: true)]
    private ?string $lastError = null;

    /**
     * @var Collection<int, IssueCalendarEvent>
     */
    #[ORM\OneToMany(targetEntity: IssueCalendarEvent::class, mappedBy: 'userOAuth', orphanRemoval: true)]
    private Collection $calendarEvents;

    /**
     * @var Collection<int, ProjectCalendarSync>
     */
    #[ORM\OneToMany(targetEntity: ProjectCalendarSync::class, mappedBy: 'userOAuth', orphanRemoval: true)]
    private Collection $projectCalendarSyncs;

    public function __construct()
    {
        $this->calendarEvents = new ArrayCollection();
        $this->projectCalendarSyncs = new ArrayCollection();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getProvider(): ?string
    {
        return $this->provider;
    }

    public function setProvider(string $provider): static
    {
        $this->provider = $provider;

        return $this;
    }

    public function getProviderId(): ?string
    {
        return $this->providerId;
    }

    public function setProviderId(string $providerId): static
    {
        $this->providerId = $providerId;

        return $this;
    }

    public function getProviderEmail(): ?string
    {
        return $this->providerEmail;
    }

    public function setProviderEmail(?string $providerEmail): static
    {
        $this->providerEmail = $providerEmail;

        return $this;
    }

    public function getUser(): ?User
    {
        return $this->user;
    }

    public function setUser(?User $user): static
    {
        $this->user = $user;

        return $this;
    }

    public function getAccessToken(): ?string
    {
        return $this->accessToken;
    }

    public function setAccessToken(?string $accessToken): static
    {
        $this->accessToken = $accessToken;

        return $this;
    }

    public function getRefreshToken(): ?string
    {
        return $this->refreshToken;
    }

    public function setRefreshToken(?string $refreshToken): static
    {
        $this->refreshToken = $refreshToken;

        return $this;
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

    public function getLastSyncedAt(): ?DateTimeImmutable
    {
        return $this->lastSyncedAt;
    }

    public function setLastSyncedAt(?DateTimeInterface $lastSyncedAt): static
    {
        $this->lastSyncedAt = UtcDateTime::nullable($lastSyncedAt);

        return $this;
    }

    public function needsReauth(): bool
    {
        return $this->needsReauth;
    }

    public function setNeedsReauth(bool $needsReauth): static
    {
        $this->needsReauth = $needsReauth;

        return $this;
    }

    public function getLastError(): ?string
    {
        return $this->lastError;
    }

    public function setLastError(?string $lastError): static
    {
        $this->lastError = $lastError !== null ? mb_substr($lastError, 0, 500) : null;

        return $this;
    }

    /**
     * @return Collection<int, IssueCalendarEvent>
     */
    public function getCalendarEvents(): Collection
    {
        return $this->calendarEvents;
    }

    /**
     * @return Collection<int, ProjectCalendarSync>
     */
    public function getProjectCalendarSyncs(): Collection
    {
        return $this->projectCalendarSyncs;
    }
}
