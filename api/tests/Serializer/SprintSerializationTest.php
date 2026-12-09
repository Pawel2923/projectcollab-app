<?php

declare(strict_types=1);

namespace App\Tests\Serializer;

use App\Entity\Project;
use App\Entity\Sprint;
use App\Entity\SprintStatusEnum;
use App\Entity\User;
use ReflectionProperty;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Serializer\Normalizer\AbstractNormalizer;
use Symfony\Component\Serializer\SerializerInterface;

final class SprintSerializationTest extends KernelTestCase
{
    public function testSprintReadSerializationIncludesIsArchivedFlag(): void
    {
        self::bootKernel();

        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);

        $archivedSprint = $this->createSprintWithIds(2, 4, true);
        $archivedPayload = json_decode(
            $serializer->serialize($archivedSprint, 'jsonld', ['groups' => ['sprint:read']]),
            true,
            512,
            \JSON_THROW_ON_ERROR
        );

        self::assertArrayHasKey('isArchived', $archivedPayload);
        self::assertTrue($archivedPayload['isArchived']);
        self::assertArrayNotHasKey('archived', $archivedPayload);

        $activeSprint = $this->createSprintWithIds(3, 4, false);
        $activePayload = json_decode(
            $serializer->serialize($activeSprint, 'jsonld', ['groups' => ['sprint:read']]),
            true,
            512,
            \JSON_THROW_ON_ERROR
        );

        self::assertArrayHasKey('isArchived', $activePayload);
        self::assertFalse($activePayload['isArchived']);
        self::assertArrayNotHasKey('archived', $activePayload);
    }

    public function testSprintUpdateDeserializationSetsIsArchivedToTrue(): void
    {
        self::bootKernel();

        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);

        $existing = $this->createSprintWithIds(2, 4, false);

        /** @var Sprint $updated */
        $updated = $serializer->deserialize(
            json_encode(['isArchived' => true], \JSON_THROW_ON_ERROR),
            Sprint::class,
            'json',
            [
                'groups' => ['sprint:update'],
                AbstractNormalizer::OBJECT_TO_POPULATE => $existing,
            ]
        );

        self::assertTrue($updated->isArchived());
    }

    private function createSprintWithIds(int $sprintId, int $projectId, bool $isArchived): Sprint
    {
        $project = new Project();
        $project->setName('Platform');
        (new ReflectionProperty(Project::class, 'id'))->setValue($project, $projectId);

        $user = new User();
        $user->setEmail('lead@example.com');
        (new ReflectionProperty(User::class, 'id'))->setValue($user, 1);

        $sprint = new Sprint();
        $sprint->setName('Sprint 1');
        $sprint->setStatus(SprintStatusEnum::CREATED);
        $sprint->setIsArchived($isArchived);
        $sprint->setProject($project);
        $sprint->setCreatedBy($user);
        $sprint->setCreatedAt();
        (new ReflectionProperty(Sprint::class, 'id'))->setValue($sprint, $sprintId);

        return $sprint;
    }
}
