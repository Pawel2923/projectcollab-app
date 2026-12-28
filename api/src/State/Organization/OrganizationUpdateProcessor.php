<?php

namespace App\State\Organization;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Organization;
use App\Exception\IncorrectProcessorDataException;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\SoftDelete\OrganizationSoftDeleteService;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

readonly class OrganizationUpdateProcessor implements ProcessorInterface
{
    public function __construct(
        private PersistProcessor               $processor,
        private OrganizationSoftDeleteService  $softDeleteService,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface            $serializer
    )
    {
    }

    /**
     * @throws ExceptionInterface
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Organization
    {
        if (!$data instanceof Organization) {
            throw new IncorrectProcessorDataException('OrganizationCreateProcessor can only process Organization objects.');
        }

        if ($data->isArchived()) {
            $this->softDeleteService->softDelete($data);
        }

        /** @var Organization $result */
        $result = $this->processor->process($data, $operation, $uriVariables, $context);

        $this->publishMercureUpdate($result);

        return $result;
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMercureUpdate(Organization $organization): void
    {
        $json = $this->serializer->serialize($organization, 'jsonld', ['groups' => ['organization:read']]);

        $this->mercurePublisher->publishToOrganizationMembers($organization, '/organizations', $json);
    }
}
