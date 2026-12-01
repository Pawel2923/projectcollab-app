<?php

declare(strict_types=1);

namespace App\Tests\Functional;

use ApiPlatform\OpenApi\Factory\OpenApiFactoryInterface;
use App\DTO\Auth\UserOAuthProviders;
use App\DTO\OrganizationInvitation\OrganizationInvitationPreviewOutput;
use App\DTO\ReportGenerateInput;
use App\Entity\Issue;
use App\Entity\Organization;
use App\Entity\OrganizationInvitation;
use App\Entity\Sprint;
use App\OpenApi\Entries\DateTimeExamples;
use DateTimeImmutable;
use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Types\Type;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\EntityManagerInterface;
use Doctrine\ORM\Tools\SchemaValidator;
use Symfony\Bundle\FrameworkBundle\Test\KernelTestCase;
use Symfony\Component\Serializer\Exception\NotNormalizableValueException;
use Symfony\Component\Serializer\SerializerInterface;
use Symfony\Component\Validator\Validator\ValidatorInterface;

final class UtcDateTimeContractTest extends KernelTestCase
{
    public function testPhpAndPostgresSessionTimezonesAreUtc(): void
    {
        self::bootKernel();

        self::assertSame('UTC', date_default_timezone_get());

        /** @var Connection $connection */
        $connection = self::getContainer()->get(Connection::class);
        $pgTimezone = $connection->fetchOne('SHOW timezone');

        self::assertSame('UTC', $pgTimezone);
    }

    public function testDoctrineSchemaMappingIsValidAndUtcTypeConvertsOffsetsBeforeSql(): void
    {
        self::bootKernel();

        /** @var EntityManagerInterface $entityManager */
        $entityManager = self::getContainer()->get(EntityManagerInterface::class);
        $validator = new SchemaValidator($entityManager);

        self::assertSame([], $validator->validateMapping());

        $platform = $entityManager->getConnection()->getDatabasePlatform();
        $type = Type::getType(Types::DATETIME_IMMUTABLE);

        $offsetDate = new DateTimeImmutable('2026-11-30T14:00:00+01:00');
        $dbValue = $type->convertToDatabaseValue($offsetDate, $platform);

        self::assertSame('2026-11-30 13:00:00', $dbValue);

        $phpValue = $type->convertToPHPValue($dbValue, $platform);
        self::assertInstanceOf(DateTimeImmutable::class, $phpValue);
        self::assertSame('UTC', $phpValue->getTimezone()->getName());
        self::assertSame('2026-11-30T13:00:00Z', $phpValue->format('Y-m-d\TH:i:s\Z'));
    }

    public function testSerializerParsesOffsetsToUtcBeforeValidationAndEmitsStrictZ(): void
    {
        self::bootKernel();

        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);
        /** @var ValidatorInterface $validator */
        $validator = self::getContainer()->get(ValidatorInterface::class);

        $sprintJson = json_encode([
            'name' => 'UTC Sprint',
            'startDate' => '2099-11-30T14:00:00+01:00',
            'endDate' => '2099-12-07T14:00:00+01:00',
        ], \JSON_THROW_ON_ERROR);

        /** @var Sprint $sprint */
        $sprint = $serializer->deserialize($sprintJson, Sprint::class, 'json', ['groups' => ['sprint:create']]);

        self::assertSame('2099-11-30T13:00:00Z', $sprint->getStartDate()?->format('Y-m-d\TH:i:s\Z'));
        self::assertSame('2099-12-07T13:00:00Z', $sprint->getEndDate()?->format('Y-m-d\TH:i:s\Z'));
        self::assertCount(0, $validator->validate($sprint, null, ['Default', 'sprint:create']));

        $idProperty = new \ReflectionProperty(Sprint::class, 'id');
        $idProperty->setValue($sprint, 42);

        $serialized = json_decode(
            $serializer->serialize($sprint, 'json', ['groups' => ['sprint:read']]),
            true,
            512,
            \JSON_THROW_ON_ERROR,
        );
        self::assertSame('2099-11-30T13:00:00Z', $serialized['startDate']);
        self::assertSame('2099-12-07T13:00:00Z', $serialized['endDate']);

        // Validation catches endDate < startDate after offset normalization (12:30Z < 13:00Z)
        $invalidIssueJson = json_encode([
            'title' => 'Inverted dates',
            'startDate' => '2026-11-30T14:00:00+01:00',
            'endDate' => '2026-11-30T12:30:00Z',
        ], \JSON_THROW_ON_ERROR);

        /** @var Issue $issue */
        $issue = $serializer->deserialize($invalidIssueJson, Issue::class, 'json', ['groups' => ['issue:create']]);
        $violations = $validator->validate($issue);
        self::assertGreaterThan(0, count($violations));
        self::assertSame('endDate', $violations[0]->getPropertyPath());
    }

    public function testReportGenerateInputAndOAuthProvidersUseDateTimeInterfaceContract(): void
    {
        self::bootKernel();

        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);
        /** @var ValidatorInterface $validator */
        $validator = self::getContainer()->get(ValidatorInterface::class);

        $json = json_encode([
            'projectId' => 1,
            'dateFrom' => '2026-11-01',
            'dateTo' => '2026-11-30T14:00:00+01:00',
        ], \JSON_THROW_ON_ERROR);

        /** @var ReportGenerateInput $input */
        $input = $serializer->deserialize($json, ReportGenerateInput::class, 'json');
        self::assertSame('2026-11-01T00:00:00Z', $input->getDateFrom()?->format('Y-m-d\TH:i:s\Z'));
        self::assertSame('2026-11-30T13:00:00Z', $input->getDateTo()?->format('Y-m-d\TH:i:s\Z'));
        self::assertCount(0, $validator->validate($input));

        $oauthDto = new UserOAuthProviders();
        $oauthDto->setProviders(['google']);
        $oauthDto->setLastSyncedAt(new DateTimeImmutable('2026-11-30T14:00:00+01:00'));
        $serializedOAuth = json_decode($serializer->serialize($oauthDto, 'json'), true, 512, \JSON_THROW_ON_ERROR);
        self::assertSame('2026-11-30T13:00:00Z', $serializedOAuth['lastSyncedAt']);

        $this->expectException(NotNormalizableValueException::class);
        $serializer->deserialize(
            json_encode(['projectId' => 1, 'dateFrom' => 'tomorrow'], \JSON_THROW_ON_ERROR),
            ReportGenerateInput::class,
            'json',
        );
    }

    public function testOrganizationInvitationAndPreviewEmitStrictUtcZStrings(): void
    {
        self::bootKernel();

        /** @var SerializerInterface $serializer */
        $serializer = self::getContainer()->get(SerializerInterface::class);

        $organization = (new Organization())->setName('Acme');
        $invitation = (new OrganizationInvitation())
            ->setOrganization($organization)
            ->setCode('K7M4P9Q2R8W3')
            ->setCreatedAt(new DateTimeImmutable('2026-11-30T14:00:00+01:00'))
            ->setExpiresAt(new DateTimeImmutable('2026-12-07T14:00:00+01:00'));

        $idProperty = new \ReflectionProperty(OrganizationInvitation::class, 'id');
        $idProperty->setValue($invitation, 99);

        $serializedInvitation = json_decode(
            $serializer->serialize($invitation, 'json', ['groups' => ['organizationInvitation:read']]),
            true,
            512,
            \JSON_THROW_ON_ERROR,
        );
        self::assertSame('2026-11-30T13:00:00Z', $serializedInvitation['createdAt']);
        self::assertSame('2026-12-07T13:00:00Z', $serializedInvitation['expiresAt']);

        $preview = new OrganizationInvitationPreviewOutput(
            code: 'K7M4P9Q2R8W3',
            organizationId: 1,
            organizationName: 'Acme',
            status: OrganizationInvitation::STATUS_VALID,
            alreadyMember: false,
            isBlocked: false,
            expiresAt: new DateTimeImmutable('2026-12-07T14:00:00+01:00'),
        );

        $serializedPreview = json_decode(
            $serializer->serialize($preview, 'json', ['groups' => ['organizationInvitation:preview']]),
            true,
            512,
            \JSON_THROW_ON_ERROR,
        );
        self::assertSame('2026-12-07T13:00:00Z', $serializedPreview['expiresAt']);
    }

    public function testOpenApiSpecificationIncludesIso8601UtcExamplesOnDateTimeProperties(): void
    {
        self::bootKernel();

        /** @var OpenApiFactoryInterface $openApiFactory */
        $openApiFactory = self::getContainer()->get('api_platform.openapi.factory');
        $openApi = $openApiFactory();
        $schemas = $openApi->getComponents()->getSchemas();

        self::assertNotNull($schemas);

        $checkedSchemas = [
            'Issue.jsonld-issue.read' => ['startDate', 'endDate', 'createdAt', 'updatedAt'],
            'Sprint.jsonld-sprint.read' => ['startDate', 'endDate', 'createdAt', 'updatedAt'],
            'ReportGenerateInput' => ['dateFrom', 'dateTo'],
            'UserOAuthProviders.jsonld' => ['lastSyncedAt'],
            'OrganizationInvitation.jsonld-organizationInvitation.read' => ['createdAt', 'expiresAt'],
            'OrganizationInvitationPreview.jsonld-organizationInvitation.preview' => ['expiresAt'],
        ];

        foreach ($checkedSchemas as $schemaName => $dateFields) {
            self::assertArrayHasKey($schemaName, $schemas, \sprintf('Missing OpenAPI schema "%s"', $schemaName));
            $properties = $this->extractSchemaProperties($schemas[$schemaName]);

            foreach ($dateFields as $field) {
                self::assertArrayHasKey($field, $properties, \sprintf('Missing "%s" on "%s"', $field, $schemaName));
                self::assertSame('date-time', $properties[$field]['format'] ?? null);
                self::assertSame(DateTimeExamples::EXAMPLE_UTC_ISO, $properties[$field]['example'] ?? null);
            }
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function extractSchemaProperties(mixed $schema): array
    {
        $properties = [];

        if (isset($schema['properties'])) {
            foreach ($schema['properties'] as $name => $definition) {
                $properties[$name] = $definition;
            }
        }

        if (isset($schema['allOf'])) {
            foreach ($schema['allOf'] as $branch) {
                $properties = array_merge($properties, $this->extractSchemaProperties($branch));
            }
        }

        return $properties;
    }
}
