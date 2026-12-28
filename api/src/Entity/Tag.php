<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\ExactFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use ApiPlatform\Metadata\QueryParameter;
use App\Filter\IssueTagFilter;
use App\Repository\TagRepository;
use App\State\TagProcessor;
use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Bridge\Doctrine\Validator\Constraints\UniqueEntity;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Serializer\Attribute\SerializedName;

#[ORM\Entity(repositoryClass: TagRepository::class)]
#[ORM\Index(name: 'idx_tag_title', fields: ['title'])]
#[ORM\UniqueConstraint(name: 'UNIQ_TAG_PROJECT_TITLE', fields: ['project', 'title'])]
#[UniqueEntity(fields: ['project', 'title'], message: 'A tag with this title already exists in this project.')]
#[ApiResource(
    operations: [
        new GetCollection(
            security: "is_granted('ROLE_USER')",
            parameters: [
                'issueId' => new QueryParameter(filter: new IssueTagFilter()),
                'projectId' => new QueryParameter(filter: new ExactFilter(), property: 'project'),
            ]
        ),
        new Get(
            security: "object.getProject() !== null && is_granted('PROJECT_VIEW', object.getProject())"
        ),
        new Post(
            denormalizationContext: ['groups' => ['tag:create']],
            security: "is_granted('ROLE_USER')"
        ),
        new Patch(
            denormalizationContext: ['groups' => ['tag:update']],
            security: "object.getProject() !== null && is_granted('PROJECT_EDIT', object.getProject())"
        ),
    ],
    normalizationContext: ['groups' => ['tag:read']],
    processor: TagProcessor::class
)]
class Tag
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    #[Groups(['tag:read', 'issue:read:item'])]
    private ?int $id = null;

    #[ORM\Column(length: 255)]
    #[Groups(['tag:read', 'tag:create', 'tag:update', 'issue:read:item'])]
    private ?string $title = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['tag:read', 'tag:create', 'tag:update', 'issue:read:item'])]
    private ?string $backgroundColor = null;

    #[ORM\Column(length: 255, nullable: true)]
    #[Groups(['tag:read', 'tag:create', 'tag:update', 'issue:read:item'])]
    private ?string $textColor = null;

    #[ORM\ManyToOne(targetEntity: Project::class)]
    #[ORM\JoinColumn(nullable: false, onDelete: 'CASCADE')]
    #[Groups(['tag:read', 'tag:create'])]
    private ?Project $project = null;

    /**
     * @var Collection<int, IssueTag>
     */
    #[ORM\OneToMany(targetEntity: IssueTag::class, mappedBy: 'tag', cascade: ['persist'])]
    private Collection $issueTags;

    #[SerializedName('issue')]
    #[Groups(['tag:create'])]
    private ?Issue $issue = null;

    #[ORM\Column]
    #[Groups(['tag:update'])]
    private bool $isArchived = false;

    public function __construct()
    {
        $this->issueTags = new ArrayCollection();
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getTitle(): ?string
    {
        return $this->title;
    }

    public function setTitle(string $title): static
    {
        $this->title = $title;

        return $this;
    }

    public function getBackgroundColor(): ?string
    {
        return $this->backgroundColor;
    }

    public function setBackgroundColor(?string $backgroundColor): static
    {
        $this->backgroundColor = $backgroundColor;

        return $this;
    }

    public function getTextColor(): ?string
    {
        return $this->textColor;
    }

    public function setTextColor(?string $textColor): static
    {
        $this->textColor = $textColor;

        return $this;
    }

    public function getProject(): ?Project
    {
        return $this->project;
    }

    public function setProject(?Project $project): static
    {
        $this->project = $project;

        return $this;
    }

    /**
     * @return Collection<int, IssueTag>
     */
    public function getIssueTags(): Collection
    {
        return $this->issueTags;
    }

    public function addIssueTag(IssueTag $issueTag): static
    {
        if (!$this->issueTags->contains($issueTag)) {
            $this->issueTags->add($issueTag);
            $issueTag->setTag($this);
        }

        return $this;
    }

    public function removeIssueTag(IssueTag $issueTag): static
    {
        if ($this->issueTags->removeElement($issueTag)) {
            if ($issueTag->getTag() === $this) {
                $issueTag->setTag(null);
            }
        }

        return $this;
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

    public function isArchived(): bool
    {
        return $this->isArchived;
    }

    public function setIsArchived(bool $isArchived): static
    {
        $this->isArchived = $isArchived;

        return $this;
    }
}
