<?php

declare(strict_types=1);

namespace App\Tests\Service\Issue;

use App\Entity\Issue;
use App\Entity\IssueStatus;
use App\Entity\IssueType;
use App\Entity\Organization;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\ProjectRole;
use App\Entity\Resolution;
use App\Entity\User;
use App\Security\RoleHierarchy;
use App\Service\Issue\IssueIntegrityValidator;
use PHPUnit\Framework\TestCase;
use ReflectionProperty;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

final class IssueIntegrityValidatorTest extends TestCase
{
    private IssueIntegrityValidator $validator;

    protected function setUp(): void
    {
        $this->validator = new IssueIntegrityValidator(new RoleHierarchy());
    }

    public function testAcceptsValidSameProjectIssueRelationsAndAssignees(): void
    {
        $project = $this->createProject(1);
        $memberUser = $this->createUser(10);
        $project->addProjectMember(
            (new ProjectMember())->setMember($memberUser)->setProject($project)->setRole((new ProjectRole())->setValue('DEVELOPER'))->setIsBlocked(false)
        );

        $parent = $this->createIssue(1, $project);
        $related = $this->createIssue(2, $project);
        $issue = $this->createIssue(3, $project)
            ->setStatus((new IssueStatus())->setValue('Todo')->setProject($project))
            ->setType((new IssueType())->setValue('Task')->setProject($project))
            ->setResolution((new Resolution())->setValue('Done')->setProject($project))
            ->setParentIssue($parent)
            ->addRelatedIssue($related)
            ->addAssignee($memberUser);

        $this->validator->validate($issue);
        $this->addToAssertionCount(1);
    }

    public function testRejectsStatusFromDifferentProject(): void
    {
        $projectA = $this->createProject(1);
        $projectB = $this->createProject(2);

        $issue = $this->createIssue(1, $projectA)
            ->setStatus((new IssueStatus())->setValue('Todo')->setProject($projectB));

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Issue status must belong to the same project.');
        $this->validator->validate($issue);
    }

    public function testRejectsSelfAsParentIssue(): void
    {
        $project = $this->createProject(1);
        $issue = $this->createIssue(1, $project);
        $issue->setParentIssue($issue);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('An issue cannot be its own parent.');
        $this->validator->validate($issue);
    }

    public function testRejectsArchivedParentIssue(): void
    {
        $project = $this->createProject(1);
        $parent = $this->createIssue(1, $project)->setIsArchived(true);
        $issue = $this->createIssue(2, $project)->setParentIssue($parent);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('Parent issue cannot be archived.');
        $this->validator->validate($issue);
    }

    public function testRejectsNonMemberAssignee(): void
    {
        $project = $this->createProject(1);
        $outsider = $this->createUser(99);
        $issue = $this->createIssue(1, $project)->addAssignee($outsider);

        $this->expectException(UnprocessableEntityHttpException::class);
        $this->expectExceptionMessage('All assignees must be active members of the project.');
        $this->validator->validate($issue);
    }

    private function createProject(int $id): Project
    {
        $org = (new Organization())->setName('Org');
        $this->setEntityId($org, $id);
        $project = (new Project())->setName('Proj ' . $id)->setOrganization($org);
        $this->setEntityId($project, $id);
        return $project;
    }

    private function createIssue(int $id, Project $project): Issue
    {
        $issue = (new Issue())->setTitle('Issue ' . $id)->setProject($project);
        $this->setEntityId($issue, $id);
        return $issue;
    }

    private function createUser(int $id): User
    {
        $user = (new User())->setEmail("user{$id}@example.com");
        $this->setEntityId($user, $id);
        return $user;
    }

    private function setEntityId(object $entity, int $id): void
    {
        $ref = new ReflectionProperty($entity, 'id');
        $ref->setValue($entity, $id);
    }
}
