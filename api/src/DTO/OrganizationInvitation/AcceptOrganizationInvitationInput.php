<?php

namespace App\DTO\OrganizationInvitation;

use ApiPlatform\Metadata\ApiResource;
use ApiPlatform\Metadata\Post;
use App\State\OrganizationInvitation\OrganizationInvitationAcceptProcessor;
use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

#[ApiResource(
    shortName: 'OrganizationInvitationAccept',
    operations: [
        new Post(
            uriTemplate: '/organization_invitations/accept',
            status: 200,
            normalizationContext: ['groups' => ['organizationInvitation:accepted']],
            denormalizationContext: ['groups' => ['organizationInvitation:accept']],
            security: "is_granted('ROLE_USER')",
            input: self::class,
            output: AcceptedOrganizationInvitationOutput::class,
            processor: OrganizationInvitationAcceptProcessor::class,
        ),
    ],
)]
final class AcceptOrganizationInvitationInput
{
    #[Assert\NotBlank]
    #[Assert\Length(max: 255)]
    #[Groups(['organizationInvitation:accept'])]
    public ?string $code = null;
}
