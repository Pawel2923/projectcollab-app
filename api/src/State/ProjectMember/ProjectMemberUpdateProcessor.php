<?php

namespace App\State\ProjectMember;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\ProjectMember;
use App\Entity\User;
use App\Security\AssociationChecker\OrganizationAssociationChecker;
use App\Service\Mercure\MercureTopicPublisherInterface;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

readonly class ProjectMemberUpdateProcessor implements ProcessorInterface
{
    public function __construct(
        #[Autowire(service: 'api_platform.doctrine.orm.state.persist_processor')]
        private ProcessorInterface             $persistProcessor,
        private Security                       $security,
        private OrganizationAssociationChecker $organizationAssociationChecker,
        private EntityManagerInterface         $entityManager,
        private LoggerInterface                $logger,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface            $serializer,
    )
    {
    }

    /**
     * @param ProjectMember $data
     * @throws ExceptionInterface
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): ProjectMember
    {
        if (!$data instanceof ProjectMember) {
            throw new BadRequestHttpException('Invalid data type');
        }

        $currentUser = $this->security->getUser();
        if (!$currentUser instanceof User) {
            throw new AccessDeniedHttpException('User not authenticated');
        }

        $project = $data->getProject();
        if (!$project) {
            throw new BadRequestHttpException('Project member has no associated project');
        }

        // Check if current user has permission to administer project members
        if (!$this->security->isGranted('PROJECT_ADMIN', $project)) {
            $this->logger->warning('ProjectMemberUpdateProcessor: User does not have permission to edit project members', [
                'userId' => $currentUser->getId(),
                'projectId' => $project->getId(),
            ]);
            throw new AccessDeniedHttpException('You do not have permission to update project members');
        }

        // Prevent users from changing their own project role
        if ($data->getMember()?->getId() === $currentUser->getId()) {
            $this->logger->warning('ProjectMemberUpdateProcessor: User attempted to change their own project role', [
                'userId' => $currentUser->getId(),
                'projectId' => $project->getId(),
            ]);
            throw new AccessDeniedHttpException('You cannot change your own project role');
        }

        $newRole = $data->getRole();

        // Get the original role to enforce CREATOR immutability and PRODUCT_OWNER rules
        $unitOfWork = $this->entityManager->getUnitOfWork();
        $originalData = $unitOfWork->getOriginalEntityData($data);
        $originalRole = $originalData['role'] ?? null;

        if ($originalRole?->getValue() === 'CREATOR') {
            throw new AccessDeniedHttpException('The CREATOR role is read-only and cannot be changed');
        }

        if ($newRole?->getValue() === 'CREATOR') {
            throw new AccessDeniedHttpException('The CREATOR role cannot be assigned manually');
        }

        if ($originalRole?->getValue() === 'PRODUCT_OWNER' && $newRole?->getValue() !== 'PRODUCT_OWNER') {
            $organization = $project->getOrganization();
            if ($organization && !$this->security->isGranted('ORGANIZATION_ADMIN', $organization)) {
                $this->logger->warning('ProjectMemberUpdateProcessor: User attempted to downgrade PRODUCT_OWNER without org admin permissions', [
                    'userId' => $currentUser->getId(),
                    'projectId' => $project->getId(),
                    'organizationId' => $organization->getId(),
                ]);
                throw new AccessDeniedHttpException('Only organization administrators can change PRODUCT_OWNER role');
            }
        }

        $this->logger->info('ProjectMemberUpdateProcessor: Updating project member role', [
            'userId' => $currentUser->getId(),
            'projectId' => $project->getId(),
            'memberId' => $data->getMember()?->getId(),
            'newRole' => $data->getRole()?->getValue(),
        ]);

        // Persist the changes (this will trigger RoleChangeListener)
        /** @var ProjectMember $result */
        $result = $this->persistProcessor->process($data, $operation, $uriVariables, $context);

        $this->publishMercureUpdate($result);

        return $result;
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMercureUpdate(ProjectMember $member): void
    {
        $project = $member->getProject();
        $projectId = $project?->getId();
        if ($project === null || $projectId === null) {
            return;
        }

        $json = $this->serializer->serialize($member, 'jsonld', ['groups' => ['projectMember:read']]);

        $this->mercurePublisher->publishToProjectMembers(
            $project,
            sprintf('/projects/%d/members', $projectId),
            $json,
        );
    }
}
