<?php

namespace App\State\OrganizationMember;

use ApiPlatform\Doctrine\Common\State\RemoveProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\OrganizationMember;
use App\Entity\User;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;

readonly class OrganizationMemberDeleteProcessor implements ProcessorInterface
{
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.remove_processor')]
        private RemoveProcessor $removeProcessor,
        private Security        $security,
        private HubInterface    $hub,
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

        $orgId = $data->getOrganization()?->getId();

        $this->removeProcessor->process($data, $operation, $uriVariables, $context);

        if ($orgId) {
            $this->publishMercureUpdate($orgId, $data);
        }
    }

    private function publishMercureUpdate(int $orgId, OrganizationMember $member): void
    {
        $topic = "/organization_members?organizationId=$orgId";
        $json = json_encode(['@id' => "/organization_members/{$member->getId()}", 'status' => 'deleted']);

        $update = new Update(
            $topic,
            $json,
            false
        );

        $this->hub->publish($update);
    }
}
