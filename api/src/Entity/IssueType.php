<?php

namespace App\Entity;

use ApiPlatform\Doctrine\Orm\Filter\SearchFilter;
use ApiPlatform\Metadata\ApiFilter;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Delete;
use ApiPlatform\Metadata\Get;
use ApiPlatform\Metadata\GetCollection;
use ApiPlatform\Metadata\Patch;
use ApiPlatform\Metadata\Post;
use App\Repository\IssueTypeRepository;
use Doctrine\ORM\Mapping as ORM;
use Symfony\Component\Serializer\Attribute\Groups;

#[ORM\Entity(repositoryClass: IssueTypeRepository::class)]
#[ApiResource(
    operations: [
        new GetCollection(
            security: "is_granted('ROLE_USER')",
        ),
        new Get(
            security: "is_granted('PROJECT_VIEW', object.getProject())",
        ),
        new Post(
            denormalizationContext: ['groups' => ['issueType:create']],
            securityPostDenormalize: "object.getProject() !== null && is_granted('PROJECT_ADMIN', object.getProject())",
        ),
        new Patch(
            denormalizationContext: ['groups' => ['issueType:update']],
            security: "is_granted('PROJECT_ADMIN', object.getProject())",
            securityPostDenormalize: "object.getProject() !== null && is_granted('PROJECT_ADMIN', object.getProject())",
        ),
        new Delete(
            security: "is_granted('PROJECT_ADMIN', object.getProject())",
        ),
    ]
)]
#[ApiFilter(SearchFilter::class, properties: ['project' => 'exact'])]
class IssueType
{
    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column]
    #[Groups(['issue:read:item'])]
    private ?int $id = null;

    #[ORM\Column(length: 255)]
    #[Groups(['issue:read:item', 'issueType:create', 'issueType:update'])]
    private ?string $value = null;

    #[ORM\ManyToOne(targetEntity: Project::class)]
    #[ORM\JoinColumn(nullable: false)]
    #[Groups(['issueType:create'])]
    private ?Project $project = null;

    public function getProject(): ?Project
    {
        return $this->project;
    }

    public function setProject(?Project $project): static
    {
        $this->project = $project;

        return $this;
    }

    public function getId(): ?int
    {
        return $this->id;
    }

    public function getValue(): ?string
    {
        return $this->value;
    }

    public function setValue(string $value): static
    {
        $this->value = $value;

        return $this;
    }
}
