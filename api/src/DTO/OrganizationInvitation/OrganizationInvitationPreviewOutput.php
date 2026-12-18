<?php

namespace App\DTO\OrganizationInvitation;

use ApiPlatform\Metadata\ApiProperty;
use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Get;
use App\State\OrganizationInvitation\OrganizationInvitationPreviewProvider;
use App\Util\UtcDateTime;
use DateTimeImmutable;
use DateTimeInterface;
use Symfony\Component\Serializer\Attribute\Groups;

#[ApiResource(
    shortName: 'OrganizationInvitationPreview',
    operations: [
        new Get(
            uriTemplate: '/organization_invitations/preview/{code}',
            requirements: ['code' => '.+'],
            normalizationContext: ['groups' => ['organizationInvitation:preview']],
            security: "is_granted('ROLE_USER')",
            provider: OrganizationInvitationPreviewProvider::class,
        ),
    ],
)]
final readonly class OrganizationInvitationPreviewOutput
{
    #[Groups(['organizationInvitation:preview'])]
    public ?DateTimeImmutable $expiresAt;

    public function __construct(
        #[ApiProperty(identifier: true)]
        #[Groups(['organizationInvitation:preview'])]
        public string $code,
        #[Groups(['organizationInvitation:preview'])]
        public int $organizationId,
        #[Groups(['organizationInvitation:preview'])]
        public string $organizationName,
        #[Groups(['organizationInvitation:preview'])]
        public string $status,
        #[Groups(['organizationInvitation:preview'])]
        public bool $alreadyMember,
        #[Groups(['organizationInvitation:preview'])]
        public bool $isBlocked,
        ?DateTimeInterface $expiresAt = null,
        #[Groups(['organizationInvitation:preview'])]
        public ?string $imageVersion = null,
        #[Groups(['organizationInvitation:preview'])]
        public ?string $imageUrl = null,
    ) {
        $this->expiresAt = UtcDateTime::nullable($expiresAt);
    }
}
