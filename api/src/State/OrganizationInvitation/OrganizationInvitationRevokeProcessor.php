<?php

namespace App\State\OrganizationInvitation;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\OrganizationInvitation;
use Doctrine\ORM\EntityManagerInterface;

/**
 * @implements ProcessorInterface<OrganizationInvitation, void>
 */
final readonly class OrganizationInvitationRevokeProcessor implements ProcessorInterface
{
    public function __construct(
        private EntityManagerInterface $entityManager,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): void
    {
        if (!$data instanceof OrganizationInvitation) {
            return;
        }

        $data->revoke();
        $this->entityManager->flush();
    }
}
