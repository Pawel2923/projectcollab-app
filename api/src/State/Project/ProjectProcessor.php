<?php

namespace App\State\Project;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Exception\AccessDeniedException;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\IssueStatus;
use App\Entity\IssueType;
use App\Entity\Organization;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\ProjectRole;
use App\Entity\ProjectSequence;
use App\Entity\Resolution;
use App\Entity\User;
use App\Repository\ProjectRoleRepository;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\Project\ProjectDefaultsProvider;
use App\Service\RoleCacheService;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Cache\InvalidArgumentException;
use Psr\Log\LoggerInterface;
use RuntimeException;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Serializer\Exception\ExceptionInterface;
use Symfony\Component\Serializer\SerializerInterface;

readonly class ProjectProcessor implements ProcessorInterface
{
    public function __construct(
        private EntityManagerInterface         $entityManager,
        private Security                       $security,
        private ProjectRoleRepository          $projectRoleRepository,
        private LoggerInterface                $logger,
        private PersistProcessor               $processor,
        private RoleCacheService               $roleCacheService,
        private MercureTopicPublisherInterface $mercurePublisher,
        private SerializerInterface            $serializer,
        private ProjectDefaultsProvider        $projectDefaultsProvider,
    )
    {
    }

    /**
     * @param Project $data
     * @param Operation $operation
     * @param array $uriVariables
     * @param array $context
     * @return mixed
     * @throws ExceptionInterface
     * @throws InvalidArgumentException
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): mixed
    {
        if (
            !$data instanceof Project ||
            !$data->getOrganization() instanceof Organization
        ) {
            return $data;
        }

        /** @var User|null $user */
        $user = $this->security->getUser();

        $role = $this->projectRoleRepository->findOneBy(['value' => "PRODUCT_OWNER"]);

        if (
            !$user instanceof User ||
            !$role instanceof ProjectRole
        ) {
            return $data;
        }

        // Generate abbreviation if not set. If abbreviation is not generated throw exception
        // Name abbreviation is required for other entities like Issue to be created
        if (empty($data->getNameAbbreviation())) {
            $this->logger->debug('ProjectProcessor: Generating new project abbreviation');

            $abbreviation = $this->generateAbbreviation($data->getName());
            $this->logger->debug('ProjectProcessor: Generated abbreviation', [
                'abbreviation' => $abbreviation,
            ]);

            if (empty($abbreviation)) {
                throw new RuntimeException('Project abbreviation could not be generated.');
            }

            $data->setNameAbbreviation($abbreviation);
        }

        $newMember = new ProjectMember();
        $newMember->setMember($user);
        $newMember->setProject($data);
        $newMember->setRole($role);
        $newMember->setIsBlocked(false);

        if (!$this->security->isGranted('PROJECT_CREATE', $data->getOrganization())) {
            throw new AccessDeniedException('You do not have permission to create a project in this organization.');
        }

        $this->createProjectSequence($data);
        $this->entityManager->persist($data);
        $this->entityManager->persist($newMember);

        // Add issue related defaults
        $locale = $data->getLocale();
        $this->addIssueStatuses($data, $locale);
        $this->addIssueTypes($data, $locale);
        $this->addResolutions($data, $locale);

        // Invalidate memberships cache so creator sees the new project immediately
        $this->roleCacheService->invalidateAllUserMemberships($user->getId());

        $result = $this->processor->process($data, $operation, $uriVariables, $context);

        $this->publishMercureUpdate($data);

        return $result;
    }

    private function generateAbbreviation(string $name): string
    {
        $this->logger->debug('ProjectProcessor: Generating abbreviation for name', [
            'name' => $name,
        ]);

        $words = preg_split('/\s+/', strtoupper(trim($name)));
        $abbreviation = '';

        if (count($words) > 1) {
            foreach ($words as $word) {
                if (strlen($abbreviation) > 3) {
                    break;
                }
                if (!empty($word)) {
                    $abbreviation .= $word[0];
                }
            }
        } else {
            $word = $words[0] ?? '';
            if (!empty($word)) {
                $abbreviation .= $word[0];
            }
        }

        return $abbreviation;
    }

    private function createProjectSequence(Project $project): ProjectSequence
    {
        $sequence = new ProjectSequence();
        $sequence->setProjectId($project);
        $sequence->setLastIssueNumber(0);
        // Set bidirectional relationship
        if ($project->getProjectSequence() !== $sequence) {
            $project->setProjectSequence($sequence);
        }

        $this->entityManager->persist($sequence);
        return $sequence;
    }

    private function addIssueStatuses(Project $project, ?string $locale): void
    {
        foreach ($this->projectDefaultsProvider->getDefaultIssueStatuses($locale) as $statusValue) {
            $status = new IssueStatus();
            $status->setValue($statusValue);
            $status->setProject($project);

            $this->entityManager->persist($status);
        }
    }

    private function addIssueTypes(Project $project, ?string $locale): void
    {
        foreach ($this->projectDefaultsProvider->getDefaultIssueTypes($locale) as $typeValue) {
            $type = new IssueType();
            $type->setValue($typeValue);
            $type->setProject($project);

            $this->entityManager->persist($type);
        }
    }

    private function addResolutions(Project $project, ?string $locale): void
    {
        foreach ($this->projectDefaultsProvider->getDefaultResolutions($locale) as $resolutionValue) {
            $resolution = new Resolution();
            $resolution->setValue($resolutionValue);
            $resolution->setProject($project);

            $this->entityManager->persist($resolution);
        }
    }

    /**
     * @throws ExceptionInterface
     */
    private function publishMercureUpdate(Project $project): void
    {
        $organizationId = $project->getOrganization()?->getId();
        $projectId = $project->getId();
        $json = $this->serializer->serialize($project, 'jsonld', ['groups' => ['project:read']]);

        if ($organizationId !== null) {
            $this->mercurePublisher->publishToProjectMembers(
                $project,
                sprintf('/organizations/%d/projects', $organizationId),
                $json,
            );
        }

        if ($projectId !== null) {
            $this->mercurePublisher->publishToProjectMembers(
                $project,
                sprintf('/projects/%d', $projectId),
                $json,
            );
        }
    }
}
