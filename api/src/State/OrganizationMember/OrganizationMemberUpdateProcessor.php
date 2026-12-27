<?php

namespace App\State\OrganizationMember;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\OrganizationMember;
use App\Entity\User;
use Doctrine\ORM\EntityManagerInterface;
use InvalidArgumentException;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

final readonly class OrganizationMemberUpdateProcessor implements ProcessorInterface
{
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.persist_processor')]
        private ProcessorInterface     $processor,
        private Security               $security,
        private EntityManagerInterface $entityManager,
        private HubInterface           $hub,
        private SerializerInterface    $serializer,
    )
    {
    }

    /**
     * @throws ExceptionInterface
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): OrganizationMember
    {
        if (!$data instanceof OrganizationMember) {
            throw new InvalidArgumentException('Expected OrganizationMember entity');
        }

        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new AccessDeniedHttpException('User not authenticated');
        }

        // Check if user has ORGANIZATION_ADMIN permission
        if (!$this->security->isGranted('ORGANIZATION_ADMIN', $data->getOrganization())) {
            throw new AccessDeniedHttpException('Access denied: Insufficient permissions');
        }

        // Prevent users from changing their own organization role
        if ($data->getMember()?->getId() === $user->getId()) {
            throw new AccessDeniedHttpException('You cannot change your own organization role');
        }

        $previousRole = null;
        if (isset($context['previous_data']) && $context['previous_data'] instanceof OrganizationMember) {
            $previousRole = $context['previous_data']->getRole()?->getValue();
        } else {
            $originalData = $this->entityManager->getUnitOfWork()->getOriginalEntityData($data);
            $previousRole = $originalData['role']?->getValue() ?? null;
        }

        $newRole = $data->getRole()?->getValue();

        if ($previousRole === 'CREATOR') {
            throw new AccessDeniedHttpException('The CREATOR role is read-only and cannot be changed');
        }

        if ($newRole === 'CREATOR') {
            throw new AccessDeniedHttpException('The CREATOR role cannot be assigned manually');
        }

        /** @var OrganizationMember $result */
        $result = $this->processor->process($data, $operation, $uriVariables, $context);

        $this->publishMercureUpdate($result);

        return $result;
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMercureUpdate(OrganizationMember $member): void
    {
        if (!$member->getOrganization()) {
            return;
        }

        $orgId = $member->getOrganization()->getId();
        $topic = "/organization_members?organizationId=$orgId";
        $json = $this->serializer->serialize($member, 'jsonld', ['groups' => ['organization_member:read']]);

        $update = new Update(
            $topic,
            $json,
            false
        );

        $this->hub->publish($update);
    }
}
