<?php

namespace App\Entity;

use App\Repository\IssueCalendarEventRepository;
use App\Util\UtcDateTime;
use DateTimeImmutable;
use DateTimeInterface;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity(repositoryClass: IssueCalendarEventRepository::class)]
#[ORM\UniqueConstraint(name: 'UNIQ_ISSUE_USER_OAUTH', fields: ['issue', 'userOAuth'])]
#[ORM\Index(name: 'IDX_ISSUE_CALENDAR_USER_OAUTH_PROVIDER', fields: ['userOAuth', 'provider'])]
class IssueCalendarEvent
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    private ?int $id = null;

    #[ORM\ManyToOne(inversedBy: 'issueCalendarEvents')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?Issue $issue = null;

    #[ORM\ManyToOne(inversedBy: 'calendarEvents')]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    private ?UserOAuth $userOAuth = null;

    #[ORM\Column(length: 50)]
    private ?string $provider = null;

    #[ORM\Column(length: 255)]
    private ?string $externalEventId = null;

    #[ORM\Column(length: 255, nullable: true)]
    private ?string $externalHtmlLink = null;

    #[ORM\Column(length: 64, nullable: true)]
    private ?string $payloadHash = null;

    #[ORM\Column(length: 128, nullable: true)]
    private ?string $externalTransactionId = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    private ?DateTimeImmutable $lastSyncedAt = null;

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getIssue(): ?Issue
    {
        return $this->issue;
    }

    public function setIssue(?Issue $issue): static
    {
        $this->issue = $issue;

        return $this;
    }

    public function getUserOAuth(): ?UserOAuth
    {
        return $this->userOAuth;
    }

    public function setUserOAuth(?UserOAuth $userOAuth): static
    {
        $this->userOAuth = $userOAuth;

        return $this;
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

    public function getExternalEventId(): ?string
    {
        return $this->externalEventId;
    }

    public function setExternalEventId(string $externalEventId): static
    {
        $this->externalEventId = $externalEventId;

        return $this;
    }

    public function getExternalHtmlLink(): ?string
    {
        return $this->externalHtmlLink;
    }

    public function setExternalHtmlLink(?string $externalHtmlLink): static
    {
        $this->externalHtmlLink = $externalHtmlLink;

        return $this;
    }

    public function getPayloadHash(): ?string
    {
        return $this->payloadHash;
    }

    public function setPayloadHash(?string $payloadHash): static
    {
        $this->payloadHash = $payloadHash;

        return $this;
    }

    public function getExternalTransactionId(): ?string
    {
        return $this->externalTransactionId;
    }

    public function setExternalTransactionId(?string $externalTransactionId): static
    {
        $this->externalTransactionId = $externalTransactionId;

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
}
