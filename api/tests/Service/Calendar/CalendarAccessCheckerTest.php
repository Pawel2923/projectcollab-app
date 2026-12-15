<?php

namespace App\Tests\Service\Calendar;

use App\Entity\Organization;
use App\Entity\OrganizationMember;
use App\Entity\OrganizationRole;
use App\Entity\Project;
use App\Entity\ProjectMember;
use App\Entity\ProjectRole;
use App\Entity\User;
use App\Security\RoleHierarchy;
use App\Service\Calendar\CalendarAccessChecker;
use PHPUnit\Framework\TestCase;
use ReflectionProperty;

final class CalendarAccessCheckerTest extends TestCase
{
    private function setId(object $entity, int $id): void
    {
        $prop = new ReflectionProperty($entity, 'id');
        $prop->setValue($entity, $id);
    }

    public function testAllowsActiveProjectViewer(): void
    {
        $checker = new CalendarAccessChecker(new RoleHierarchy());
        $user = (new User())->setEmail('viewer@example.com');
        $this->setId($user, 10);

        $org = new Organization();
        $project = (new Project())->setOrganization($org);
        $role = (new ProjectRole())->setValue('VIEWER');
        $member = (new ProjectMember())->setMember($user)->setRole($role)->setIsBlocked(false);
        $project->addProjectMember($member);

        self::assertTrue($checker->canUserViewProject($user, $project));
    }

    public function testDeniesBlockedProjectMember(): void
    {
        $checker = new CalendarAccessChecker(new RoleHierarchy());
        $user = (new User())->setEmail('blocked@example.com');
        $this->setId($user, 11);

        $org = new Organization();
        $project = (new Project())->setOrganization($org);
        $role = (new ProjectRole())->setValue('DEVELOPER');
        $member = (new ProjectMember())->setMember($user)->setRole($role)->setIsBlocked(true);
        $project->addProjectMember($member);

        self::assertFalse($checker->canUserViewProject($user, $project));
    }

    public function testDeniesArchivedProjectEvenForMember(): void
    {
        $checker = new CalendarAccessChecker(new RoleHierarchy());
        $user = (new User())->setEmail('member@example.com');
        $this->setId($user, 12);

        $org = new Organization();
        $project = (new Project())->setOrganization($org)->setIsArchived(true);
        $role = (new ProjectRole())->setValue('ADMIN');
        $member = (new ProjectMember())->setMember($user)->setRole($role)->setIsBlocked(false);
        $project->addProjectMember($member);

        self::assertFalse($checker->canUserViewProject($user, $project));
    }

    public function testAllowsNonBlockedOrganizationAdmin(): void
    {
        $checker = new CalendarAccessChecker(new RoleHierarchy());
        $user = (new User())->setEmail('orgadmin@example.com');
        $this->setId($user, 13);

        $org = new Organization();
        $orgRole = (new OrganizationRole())->setValue('ADMIN');
        $orgMember = (new OrganizationMember())->setMember($user)->setRole($orgRole)->setIsBlocked(false);
        $org->addOrganizationMember($orgMember);

        $project = (new Project())->setOrganization($org);

        self::assertTrue($checker->canUserViewProject($user, $project));
    }

    public function testDeniesNonMember(): void
    {
        $checker = new CalendarAccessChecker(new RoleHierarchy());
        $user = (new User())->setEmail('outsider@example.com');
        $this->setId($user, 14);

        $org = new Organization();
        $project = (new Project())->setOrganization($org);

        self::assertFalse($checker->canUserViewProject($user, $project));
    }
}
