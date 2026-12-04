<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\DateFilter;
use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Doctrine\Orm\Filter\OrderFilter;
use ApiPlatform\Metadata\ApiFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Repository\MessageRepository;
use App\State\Message\MessageCreateProcessor;
use App\State\Message\MessageUpdateProcessor;
use App\Util\UtcDateTime;
use DateTimeImmutable;
use DateTimeInterface;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Serializer\Attribute\Ignore;

#[ORM\Entity(repositoryClass: MessageRepository::class)]
#[ApiResource(
    operations: [
        new Get(
            security: "is_granted('MESSAGE_VIEW', object)"
        ),
        new GetCollection(
            paginationEnabled: true,
            paginationClientEnabled: true,
            paginationClientItemsPerPage: true,
            security: "is_granted('ROLE_USER')",
            parameters: [
                'chat' => new QueryParameter(filter: new ExactFilter(), property: 'chat'),
            ]
        ),
        new Post(
            processor: MessageCreateProcessor::class
        ),
        new Patch(
            denormalizationContext: ['groups' => ['message:update']],
            security: "is_granted('MESSAGE_EDIT', object)",
            processor: MessageUpdateProcessor::class
        ),
        new Delete(
            security: "is_granted('MESSAGE_DELETE', object)"
        )
    ],
    normalizationContext: ['groups' => ['message:read']],
    denormalizationContext: ['groups' => ['message:create']],
    mercure: [
        'private' => false,
        'topics' => [
            '@= "/messages/" ~ object.getId()',
            '@= "/chats/" ~ object.getChat().getId()',
        ],
    ],
)]
#[ApiFilter(OrderFilter::class, properties: ['createdAt' => 'DESC'])]
#[ApiFilter(DateFilter::class, properties: ['createdAt'])]
#[ORM\HasLifecycleCallbacks]
class Message
{
    public const string SYSTEM_MEMBER_JOINED = 'member_joined';
    public const string SYSTEM_MEMBER_REMOVED = 'member_removed';

    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    #[Groups(['message:read'])]
    private ?int $id = null;

    #[ORM\Column(type: Types::TEXT)]
    #[Groups(['message:read', 'message:create', 'message:update'])]
    private ?string $content = null;

    #[ORM\ManyToOne(inversedBy: 'messages')]
    #[ORM\JoinColumn(nullable: false)]
    #[Groups(['message:read', 'message:create'])]
    private ?Chat $chat = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['message:read'])]
    private ?ChatMember $sender = null;

    #[ORM\ManyToOne]
    #[ORM\JoinColumn(nullable: true, onDelete: 'SET NULL')]
    #[Groups(['message:read'])]
    private ?User $senderUser = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE)]
    #[Groups(['message:read'])]
    private ?DateTimeImmutable $createdAt = null;

    #[ORM\Column(type: Types::DATETIME_IMMUTABLE, nullable: true)]
    #[Groups(['message:read'])]
    private ?DateTimeImmutable $updatedAt = null;

    #[ORM\Column]
    #[Groups(['message:read', 'message:update'])]
    private bool $isDeleted = false;

    #[ORM\Column(length: 64, nullable: true)]
    #[Groups(['message:read'])]
    private ?string $systemType = null;

    /**
     * @var array<string, mixed>|null
     */
    #[ORM\Column(type: Types::JSON, nullable: true)]
    #[Groups(['message:read'])]
    private ?array $systemPayload = null;

    #[ORM\ManyToOne(targetEntity: self::class, inversedBy: 'replies')]
    #[Groups(['message:read', 'message:create'])]
    private ?self $parent = null;

    /**
     * @var Collection<int, self>
     */
    #[ORM\OneToMany(targetEntity: self::class, mappedBy: 'parent')]
    #[Groups(['message:read'])]
    private Collection $replies;

    public function __construct()
    {
        $this->replies = new ArrayCollection();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getContent(): ?string
    {
        return $this->content;
    }

    public function setContent(string $content): static
    {
        $this->content = $content;

        return $this;
    }

    public function getChat(): ?Chat
    {
        return $this->chat;
    }

    public function setChat(?Chat $chat): static
    {
        $this->chat = $chat;

        return $this;
    }

    public function getSender(): ?ChatMember
    {
        return $this->sender;
    }

    public function setSender(?ChatMember $sender): static
    {
        $this->sender = $sender;
        if ($sender?->getMember() !== null) {
            $this->senderUser = $sender->getMember();
        }

        return $this;
    }

    public function getSenderUser(): ?User
    {
        return $this->senderUser;
    }

    public function setSenderUser(?User $senderUser): static
    {
        $this->senderUser = $senderUser;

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

    public function getUpdatedAt(): ?DateTimeImmutable
    {
        return $this->updatedAt;
    }

    public function setUpdatedAt(?DateTimeInterface $updatedAt): static
    {
        $this->updatedAt = UtcDateTime::nullable($updatedAt);

        return $this;
    }

    public function getIsDeleted(): bool
    {
        return $this->isDeleted;
    }

    #[Ignore]
    public function isDeleted(): ?bool
    {
        return $this->isDeleted;
    }

    public function setIsDeleted(bool $isDeleted): static
    {
        $this->isDeleted = $isDeleted;

        return $this;
    }

    public function getSystemType(): ?string
    {
        return $this->systemType;
    }

    public function setSystemType(?string $systemType): static
    {
        $this->systemType = $systemType;

        return $this;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function getSystemPayload(): ?array
    {
        return $this->systemPayload;
    }

    /**
     * @param array<string, mixed>|null $systemPayload
     */
    public function setSystemPayload(?array $systemPayload): static
    {
        $this->systemPayload = $systemPayload;

        return $this;
    }

    public function getParent(): ?self
    {
        return $this->parent;
    }

    public function setParent(?self $parent): static
    {
        $this->parent = $parent;

        return $this;
    }

    /**
     * @return Collection<int, self>
     */
    public function getReplies(): Collection
    {
        return $this->replies;
    }

    public function addReply(self $reply): static
    {
        if (!$this->replies->contains($reply)) {
            $this->replies->add($reply);
            $reply->setParent($this);
        }

        return $this;
    }

    public function removeReply(self $reply): static
    {
        if ($this->replies->removeElement($reply)) {
            // set the owning side to null (unless already changed)
            if ($reply->getParent() === $this) {
                $reply->setParent(null);
            }
        }

        return $this;
    }

    #[ORM\PrePersist]
    public function setCreatedAtValue(): void
    {
        if ($this->createdAt === null) {
            $this->createdAt = UtcDateTime::now();
        }
    }
}
