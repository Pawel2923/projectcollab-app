<?php

namespace App\DTO\OrganizationInvitation;

use Symfony\Component\Serializer\Attribute\Groups;

final readonly class AcceptedOrganizationInvitationOutput
{
    public function __construct(
        #[Groups(['organizationInvitation:accepted'])]
        public int $organizationId,
        #[Groups(['organizationInvitation:accepted'])]
        public string $organizationName,
        #[Groups(['organizationInvitation:accepted'])]
        public int $membershipId,
    ) {
    }
}
