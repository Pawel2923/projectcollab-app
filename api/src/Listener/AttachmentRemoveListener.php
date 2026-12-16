<?php

declare(strict_types=1);

namespace App\Listener;

use App\Entity\Attachment;
use App\Service\Attachment\AttachmentStorage;
use Doctrine\Bundle\DoctrineBundle\Attribute\AsDoctrineListener;
use Doctrine\ORM\Event\PostRemoveEventArgs;
use Doctrine\ORM\Events;

#[AsDoctrineListener(event: Events::postRemove, priority: 500, connection: 'default')]
readonly class AttachmentRemoveListener
{
    public function __construct(
        private AttachmentStorage $attachmentStorage,
    ) {
    }

    public function postRemove(PostRemoveEventArgs $args): void
    {
        $entity = $args->getObject();

        if (!$entity instanceof Attachment) {
            return;
        }

        $this->attachmentStorage->delete($entity);
    }
}
