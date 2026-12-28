<?php

namespace App\State\OrganizationMember;

use ApiPlatform\Doctrine\Common\State\RemoveProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\User;
use App\Service\Mercure\MercureTopicPublisherInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

readonly class OrganizationMemberDeleteProcessor implements ProcessorInterface
{
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.remove_processor')]
        private RemoveProcessor                $removeProcessor,
        private Security                       $security,
        private MercureTopicPublisherInterface $mercurePublisher,
    )
    {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): void
    {
        if (!$data instanceof OrganizationMember) {
            return;
        }

        $currentUser = $this->security->getUser();
        if (!$currentUser instanceof User) {
            throw new AccessDeniedHttpException('User not authenticated');
        }

        if ($data->getMember()?->getId() === $currentUser->getId()) {
            throw new AccessDeniedHttpException('You cannot remove yourself from the organization');
        }

        if ($data->getRole()?->getValue() === 'CREATOR') {
            throw new AccessDeniedHttpException('You cannot remove the organization creator');
        }

        $organization = $data->getOrganization();
        $orgId = $organization?->getId();
        $memberId = $data->getId();
        $removedUserId = $data->getMember()?->getId();

        $this->removeProcessor->process($data, $operation, $uriVariables, $context);

        if ($organization instanceof Organization && $orgId !== null) {
            $this->publishMercureUpdate($organization, $orgId, $memberId, $removedUserId);
        }
    }

    private function publishMercureUpdate(Organization $organization, int $orgId, ?int $memberId, ?int $removedUserId): void
    {
        $json = json_encode(['@id' => "/organization_members/$memberId", 'status' => 'deleted'], JSON_THROW_ON_ERROR);

        $this->mercurePublisher->publishToOrganizationMembers(
            $organization,
            sprintf('/organizations/%d/members', $orgId),
            $json,
        );

        if ($removedUserId !== null) {
            $removedPayload = json_encode(['@id' => "/core-api/organizations/$orgId", 'status' => 'removed'], JSON_THROW_ON_ERROR);
            $this->mercurePublisher->publishToUsers([$removedUserId], '/organizations', $removedPayload);
        }
    }
}
