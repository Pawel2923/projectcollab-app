<?php

declare(strict_types=1);

namespace App\Listener;

use App\Entity\Organization;
use App\Service\Organization\OrganizationImageStorage;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsDoctrineListener;
use Doctrine\ORM\Event\PostRemoveEventArgs;
use Doctrine\ORM\Events;

#[AsDoctrineListener(event: Events::postRemove, priority: 500, connection: 'default')]
readonly class OrganizationRemoveListener
{
    public function __construct(
        private OrganizationImageStorage $imageStorage,
    ) {
    }

    public function postRemove(PostRemoveEventArgs $args): void
    {
        $entity = $args->getObject();

        if (!$entity instanceof Organization) {
            return;
        }

        $this->imageStorage->deleteNonBlocking($entity->getImagePath(), $entity->getId());
    }
}
