<?php

declare(strict_types=1);

namespace App\Listener;

use App\Entity\Project;
use App\Service\Project\ProjectImageStorage;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsDoctrineListener;
use Doctrine\ORM\Event\PostRemoveEventArgs;
use Doctrine\ORM\Events;

#[AsDoctrineListener(event: Events::postRemove, priority: 500, connection: 'default')]
readonly class ProjectRemoveListener
{
    public function __construct(
        private ProjectImageStorage $imageStorage,
    ) {
    }

    public function postRemove(PostRemoveEventArgs $args): void
    {
        $entity = $args->getObject();

        if (!$entity instanceof Project) {
            return;
        }

        $this->imageStorage->deleteNonBlocking($entity->getImagePath(), $entity->getId());
    }
}
