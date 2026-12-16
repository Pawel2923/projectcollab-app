<?php

declare(strict_types=1);

namespace App\Listener;

use App\Entity\Report;
use App\Service\Report\ReportStorage;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsDoctrineListener;
use Doctrine\ORM\Event\PostRemoveEventArgs;
use Doctrine\ORM\Events;

#[AsDoctrineListener(event: Events::postRemove, priority: 500, connection: 'default')]
readonly class ReportRemoveListener
{
    public function __construct(
        private ReportStorage $reportStorage,
    ) {
    }

    public function postRemove(PostRemoveEventArgs $args): void
    {
        $entity = $args->getObject();

        if (!$entity instanceof Report) {
            return;
        }

        $this->reportStorage->delete($entity);
    }
}
