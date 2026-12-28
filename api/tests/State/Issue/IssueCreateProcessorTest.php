<?php

declare(strict_types=1);

namespace App\Tests\State\Issue;

use ApiPlatform\Metadata\Post;
use App\Entity\Issue;
use App\Entity\Project;
use App\Entity\ProjectSequence;
use App\Entity\User;
use App\Service\Issue\IssueIntegrityValidator;
use App\Service\Mercure\MercureTopicPublisherInterface;
use App\State\Issue\IssueCreateProcessor;
use Doctrine\DBAL\LockMode;
use Doctrine\ORM\EntityManagerInterface;
use PHPUnit\Framework\TestCase;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\Serializer\SerializerInterface;

final class IssueCreateProcessorTest extends TestCase
{
    public function testLocksProjectSequenceInsideTransactionAndOmitsDescriptionFromLogs(): void
    {
        $sequence = new ProjectSequence();
        $sequence->setLastIssueNumber(41);
        $this->setEntityId($sequence, 7);

        $project = new Project();
        $project->setName('Apollo');
        $project->setNameAbbreviation('APO');
        $project->setProjectSequence($sequence);
        $this->setEntityId($project, 3);

        $reporter = new User();
        $reporter->setEmail('reporter@example.com');
        $this->setEntityId($reporter, 10);

        $issue = new Issue();
        $issue->setTitle('Secret Roadmap Item');
        $issue->setDescription('CONFIDENTIAL-DESCRIPTION-MUST-NOT-BE-LOGGED');
        $issue->setProject($project);
        $issue->setReporter($reporter);

        $em = $this->createMock(EntityManagerInterface::class);
        $em->expects(self::once())
            ->method('wrapInTransaction')
            ->willReturnCallback(static fn (callable $callback) => $callback($em));
        $em->expects(self::once())
            ->method('find')
            ->with(ProjectSequence::class, 7, LockMode::PESSIMISTIC_WRITE)
            ->willReturn($sequence);
        $em->expects(self::once())
            ->method('refresh')
            ->with($sequence, LockMode::PESSIMISTIC_WRITE);
        $em->expects(self::exactly(3))->method('persist');

        $security = $this->createStub(Security::class);

        $loggedContexts = [];
        $logger = $this->createStub(LoggerInterface::class);
        $logger->method('debug')->willReturnCallback(function (string $message, array $context = []) use (&$loggedContexts): void {
            $loggedContexts[] = json_encode([$message, $context]);
        });

        $mercure = $this->createMock(MercureTopicPublisherInterface::class);
        $mercure->expects(self::once())
            ->method('publishToProjectMembers')
            ->with($project, '/projects/3/issues', '{"key":"APO-42"}');

        $serializer = $this->createStub(SerializerInterface::class);
        $serializer->method('serialize')->willReturn('{"key":"APO-42"}');

        $validator = $this->createMock(IssueIntegrityValidator::class);
        $validator->expects(self::once())->method('validate')->with($issue);

        $processor = new IssueCreateProcessor($em, $security, $logger, $mercure, $serializer, $validator);
        $result = $processor->process($issue, new Post());

        self::assertSame($issue, $result);
        self::assertSame('APO-42', $issue->getKey());
        self::assertSame(42, $sequence->getLastIssueNumber());
        foreach ($loggedContexts as $entry) {
            self::assertStringNotContainsString('CONFIDENTIAL-DESCRIPTION-MUST-NOT-BE-LOGGED', (string) $entry);
        }
    }

    private function setEntityId(object $entity, int $id): void
    {
        $ref = new \ReflectionProperty($entity, 'id');
        $ref->setValue($entity, $id);
    }
}
