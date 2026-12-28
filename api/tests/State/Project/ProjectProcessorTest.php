<?php

declare(strict_types=1);

namespace App\Tests\State\Project;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Post;
use App\Entity\IssueStatus;
use App\Entity\IssueType;
use App\Entity\Organization;
use App\Entity\Project;
use App\Entity\ProjectRole;
use App\Entity\Resolution;
use App\Entity\User;
use App\Repository\ChatMemberRepository;
use App\Repository\OrganizationMemberRepository;
use App\Repository\ProjectMemberRepository;
use App\Repository\ProjectRoleRepository;
use App\Service\Locale\LocaleResolver;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\Service\Project\ProjectDefaultsProvider;
use App\Service\RoleCacheService;
use App\State\Project\ProjectProcessor;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\Persistence\ManagerRegistry;
use Doctrine\Persistence\ObjectManager;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;
use ReflectionProperty;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Cache\Adapter\ArrayAdapter;
use Symfony\Component\Serializer\SerializerInterface;
use Symfony\Component\Translation\Loader\YamlFileLoader;
use Symfony\Component\Translation\Translator;

final class ProjectProcessorTest extends TestCase
{
    public function testPersistsEnglishDefaultsWhenLocaleIsEnglish(): void
    {
        $persistedEntities = [];
        $processor = $this->createProcessor($persistedEntities);

        $project = $this->createProject('en');
        $processor->process($project, new Post());

        $statuses = $this->extractValues($persistedEntities, IssueStatus::class);
        $types = $this->extractValues($persistedEntities, IssueType::class);
        $resolutions = $this->extractValues($persistedEntities, Resolution::class);

        self::assertSame(['To Do', 'In Progress', 'Done'], $statuses);
        self::assertSame(['Task', 'Subtask', 'Bug'], $types);
        self::assertSame(
            ['Implemented', 'Abandoned', 'Duplicate', "Won't Fix", 'Cannot Reproduce'],
            $resolutions
        );
    }

    public function testFallsBackToBaseLocaleDefaultsWhenLocaleIsOmitted(): void
    {
        $persistedEntities = [];
        $processor = $this->createProcessor($persistedEntities);

        $project = $this->createProject(null);
        $processor->process($project, new Post());

        $statuses = $this->extractValues($persistedEntities, IssueStatus::class);
        $types = $this->extractValues($persistedEntities, IssueType::class);
        $resolutions = $this->extractValues($persistedEntities, Resolution::class);

        self::assertSame(['Do zrobienia', 'W trakcie', 'Gotowe'], $statuses);
        self::assertSame(['Zadanie', 'Podzadanie', 'Błąd'], $types);
        self::assertSame(
            ['Wdrożone', 'Porzucone', 'Duplikat', 'Nie będzie naprawione', 'Nie można odtworzyć'],
            $resolutions
        );
    }

    /**
     * @param list<object> $persistedEntities
     */
    private function createProcessor(array &$persistedEntities): ProjectProcessor
    {
        $entityManager = $this->createStub(EntityManagerInterface::class);
        $entityManager->method('persist')->willReturnCallback(function (object $entity) use (&$persistedEntities): void {
            $persistedEntities[] = $entity;
        });

        $user = new User();
        $user->setEmail('creator@example.com');
        (new ReflectionProperty($user, 'id'))->setValue($user, 1);

        $security = $this->createStub(Security::class);
        $security->method('getUser')->willReturn($user);
        $security->method('isGranted')->willReturn(true);

        $role = new ProjectRole();
        $role->setValue('PRODUCT_OWNER');

        $projectRoleRepository = $this->createStub(ProjectRoleRepository::class);
        $projectRoleRepository->method('findOneBy')->willReturn($role);

        $managerRegistry = $this->createStub(ManagerRegistry::class);
        $managerRegistry->method('getManagerForClass')->willReturn($this->createStub(ObjectManager::class));
        $persistProcessor = new PersistProcessor($managerRegistry);

        $roleCacheService = new RoleCacheService(
            new ArrayAdapter(),
            $this->createStub(OrganizationMemberRepository::class),
            $this->createStub(ProjectMemberRepository::class),
            $this->createStub(ChatMemberRepository::class),
            new NullLogger(),
        );
        $publisher = $this->createStub(MercureTopicPublisherInterface::class);

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{}');

        $translator = new Translator('pl');
        $translator->addLoader('yaml', new YamlFileLoader());
        $translator->addResource('yaml', dirname(__DIR__, 3) . '/translations/project_defaults.pl.yaml', 'pl', 'project_defaults');
        $translator->addResource('yaml', dirname(__DIR__, 3) . '/translations/project_defaults.en.yaml', 'en', 'project_defaults');
        $translator->setFallbackLocales(['pl', 'en']);

        return new ProjectProcessor(
            $entityManager,
            $security,
            $projectRoleRepository,
            new NullLogger(),
            $persistProcessor,
            $roleCacheService,
            $publisher,
            $serializer,
            new ProjectDefaultsProvider($translator, new LocaleResolver()),
        );
    }

    private function createProject(?string $locale): Project
    {
        $organization = new Organization();
        $organization->setName('Acme');

        $project = new Project();
        $project->setName('Alpha Project');
        $project->setOrganization($organization);
        if ($locale !== null) {
            $project->setLocale($locale);
        }

        return $project;
    }

    /**
     * @template T of object
     * @param list<object> $entities
     * @param class-string<T> $className
     * @return list<string|null>
     */
    private function extractValues(array $entities, string $className): array
    {
        $values = [];
        foreach ($entities as $entity) {
            if ($entity instanceof $className && method_exists($entity, 'getValue')) {
                $values[] = $entity->getValue();
            }
        }

        return $values;
    }
}
