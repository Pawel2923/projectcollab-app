<?php

namespace App\DTO\OrganizationInvitation;

use Symfony\Component\Serializer\Attribute\Groups;
use Symfony\Component\Validator\Constraints as Assert;

final class CreateOrganizationInvitationInput
{
    #[Assert\NotNull]
    #[Assert\Positive]
    #[Groups(['organizationInvitation:create'])]
    public ?int $organizationId = null;

    #[Assert\Range(min: 1, max: 8760)]
    #[Groups(['organizationInvitation:create'])]
    public ?int $expiresInHours = null;

    #[Assert\Range(min: 1, max: 10000)]
    #[Groups(['organizationInvitation:create'])]
    public ?int $maxUses = null;
}
