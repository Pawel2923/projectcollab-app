import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import type {
  ProjectMember,
  ProjectMemberCandidate,
  ProjectRoleValue,
} from "../models/project"
import {
  canArchiveProject,
  canChangeProjectMemberRole,
  canInviteProjectMembers,
  canManageProject,
  canManageProjectImage,
  canManageProjectMemberRoles,
  canManageProjectReports,
  canRemoveProjectMember,
  filterInvitableProjectCandidates,
} from "./project-permissions"

function createMember(
  userId: number,
  role: ProjectRoleValue | null,
  isBlocked: boolean = false
): ProjectMember {
  return {
    id: userId * 10,
    projectId: 11,
    member: { id: userId, email: `user${userId}@example.com` },
    role,
    isBlocked,
    joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
  }
}

describe("project-permissions", () => {
  it("allows system ROLE_ADMIN and organization managers", () => {
    expect(
      canManageProject({
        projectMembers: [],
        currentUserId: 1,
        currentUserRoles: ["ROLE_USER", "ROLE_ADMIN"],
      })
    ).toBe(true)

    expect(
      canManageProject({
        projectMembers: [],
        currentUserId: 1,
        canManageOrganization: true,
      })
    ).toBe(true)
  })

  it("allows unblocked project CREATOR, ADMIN, and PRODUCT_OWNER", () => {
    for (const role of ["CREATOR", "ADMIN", "PRODUCT_OWNER"] as const) {
      expect(
        canManageProject({
          projectMembers: [createMember(42, role)],
          currentUserId: 42,
        })
      ).toBe(true)
    }
  })

  it("denies SCRUM_MASTER, regular project roles, blocked managers, and anonymous users", () => {
    for (const role of [
      "SCRUM_MASTER",
      "DEVELOPER",
      "EDITOR",
      "MEMBER",
      "VIEWER",
      null,
    ] as const) {
      expect(
        canManageProject({
          projectMembers: [createMember(42, role)],
          currentUserId: 42,
        })
      ).toBe(false)
    }

    expect(
      canManageProject({
        projectMembers: [createMember(42, "PRODUCT_OWNER", true)],
        currentUserId: 42,
      })
    ).toBe(false)

    expect(
      canManageProject({
        projectMembers: [createMember(42, "ADMIN")],
        currentUserId: null,
      })
    ).toBe(false)
  })

  it("only allows project admins, product owners, and system admins to archive", () => {
    expect(
      canArchiveProject({
        projectMembers: [createMember(42, "CREATOR")],
        currentUserId: 42,
      })
    ).toBe(true)
    expect(
      canArchiveProject({
        projectMembers: [createMember(42, "ADMIN")],
        currentUserId: 42,
      })
    ).toBe(true)
    expect(
      canArchiveProject({
        projectMembers: [createMember(42, "PRODUCT_OWNER")],
        currentUserId: 42,
      })
    ).toBe(true)
    expect(
      canArchiveProject({
        projectMembers: [createMember(42, "SCRUM_MASTER")],
        currentUserId: 42,
      })
    ).toBe(false)
    expect(
      canArchiveProject({
        projectMembers: [createMember(42, "ADMIN", true)],
        currentUserId: 42,
      })
    ).toBe(false)
    expect(
      canArchiveProject({
        projectMembers: [],
        currentUserId: 42,
        currentUserRoles: ["ROLE_ADMIN"],
      })
    ).toBe(true)
    expect(
      canArchiveProject({
        projectMembers: [],
        currentUserId: 42,
        canManageOrganization: true,
      })
    ).toBe(true)
  })

  it("allows only project admins, product owners, org managers, and system admins to edit member roles", () => {
    for (const role of ["CREATOR", "ADMIN", "PRODUCT_OWNER"] as const) {
      expect(
        canManageProjectMemberRoles({
          projectMembers: [createMember(42, role)],
          currentUserId: 42,
        })
      ).toBe(true)
    }

    expect(
      canManageProjectMemberRoles({
        projectMembers: [createMember(42, "SCRUM_MASTER")],
        currentUserId: 42,
      })
    ).toBe(false)

    expect(
      canManageProjectMemberRoles({
        projectMembers: [createMember(42, "ADMIN", true)],
        currentUserId: 42,
      })
    ).toBe(false)

    expect(
      canManageProjectMemberRoles({
        projectMembers: [],
        currentUserId: 42,
        canManageOrganization: true,
      })
    ).toBe(true)

    expect(
      canManageProjectMemberRoles({
        projectMembers: [],
        currentUserId: 42,
        currentUserRoles: ["ROLE_ADMIN"],
      })
    ).toBe(true)
  })

  it("never allows changing the current user's own role or the creator's role, regardless of role", () => {
    for (const role of [
      "CREATOR",
      "ADMIN",
      "PRODUCT_OWNER",
      "SCRUM_MASTER",
      "DEVELOPER",
      "EDITOR",
      "MEMBER",
      "VIEWER",
      null,
    ] as const) {
      expect(canChangeProjectMemberRole(createMember(42, role), 42, true)).toBe(
        false
      )
    }

    expect(
      canChangeProjectMemberRole(createMember(10, "CREATOR"), 42, true)
    ).toBe(false)
    expect(
      canChangeProjectMemberRole(createMember(99, "DEVELOPER"), 42, false)
    ).toBe(false)
    expect(
      canChangeProjectMemberRole(createMember(99, "DEVELOPER"), 42, true)
    ).toBe(true)
    expect(
      canChangeProjectMemberRole(createMember(99, "MEMBER"), 42, true)
    ).toBe(true)
    expect(
      canChangeProjectMemberRole(
        createMember(99, "PRODUCT_OWNER"),
        42,
        true,
        false
      )
    ).toBe(false)
    expect(
      canChangeProjectMemberRole(
        createMember(99, "PRODUCT_OWNER"),
        42,
        true,
        true
      )
    ).toBe(true)
  })

  it("never allows removing the current user or the creator, regardless of role", () => {
    for (const role of [
      "CREATOR",
      "ADMIN",
      "PRODUCT_OWNER",
      "SCRUM_MASTER",
      "DEVELOPER",
      "VIEWER",
    ] as const) {
      expect(canRemoveProjectMember(createMember(42, role), 42, true)).toBe(
        false
      )
    }

    expect(canRemoveProjectMember(createMember(10, "CREATOR"), 42, true)).toBe(
      false
    )
    expect(
      canRemoveProjectMember(createMember(99, "DEVELOPER"), 42, false)
    ).toBe(false)
    expect(
      canRemoveProjectMember(createMember(99, "DEVELOPER"), 42, true)
    ).toBe(true)
  })

  it("allows only project admins, product owners, organization managers, and system admins to invite project members", () => {
    for (const role of ["CREATOR", "ADMIN", "PRODUCT_OWNER"] as const) {
      expect(
        canInviteProjectMembers({
          projectMembers: [createMember(42, role)],
          currentUserId: 42,
        })
      ).toBe(true)
    }
    expect(
      canInviteProjectMembers({
        projectMembers: [createMember(42, "SCRUM_MASTER")],
        currentUserId: 42,
      })
    ).toBe(false)
    expect(
      canInviteProjectMembers({
        projectMembers: [createMember(42, "DEVELOPER")],
        currentUserId: 42,
      })
    ).toBe(false)
    expect(
      canInviteProjectMembers({
        projectMembers: [],
        currentUserId: 42,
        canManageOrganization: true,
      })
    ).toBe(true)
  })

  it("filters invitable project candidates by excluding existing project members, blocked org members, and applying case-insensitive search", () => {
    const candidates: readonly ProjectMemberCandidate[] = [
      {
        userId: 1,
        email: "alice@example.com",
        username: "Alice Dev",
        isBlocked: false,
      },
      {
        userId: 2,
        email: "bob@example.com",
        username: "Bob QA",
        isBlocked: false,
      },
      {
        userId: 3,
        email: "charlie@example.com",
        username: "Charlie Blocked",
        isBlocked: true,
      },
      {
        userId: 4,
        email: "dana@example.com",
        isBlocked: false,
      },
    ]
    const existingMembers = [createMember(1, "ADMIN")]

    expect(
      filterInvitableProjectCandidates(candidates, existingMembers)
    ).toEqual([candidates[1], candidates[3]])

    expect(
      filterInvitableProjectCandidates(candidates, existingMembers, "  bob ")
    ).toEqual([candidates[1]])

    expect(
      filterInvitableProjectCandidates(candidates, existingMembers, "DANA@")
    ).toEqual([candidates[3]])

    expect(
      filterInvitableProjectCandidates(candidates, existingMembers, "alice")
    ).toEqual([])
  })

  it("allows only project CREATOR, ADMIN, PRODUCT_OWNER, org managers, and system admins to manage the project image", () => {
    for (const role of ["CREATOR", "ADMIN", "PRODUCT_OWNER"] as const) {
      expect(
        canManageProjectImage({
          projectMembers: [createMember(42, role)],
          currentUserId: 42,
        })
      ).toBe(true)
    }

    for (const role of [
      "SCRUM_MASTER",
      "DEVELOPER",
      "EDITOR",
      "MEMBER",
      "VIEWER",
      null,
    ] as const) {
      expect(
        canManageProjectImage({
          projectMembers: [createMember(42, role)],
          currentUserId: 42,
        })
      ).toBe(false)
    }

    expect(
      canManageProjectImage({
        projectMembers: [createMember(42, "ADMIN", true)],
        currentUserId: 42,
      })
    ).toBe(false)

    expect(
      canManageProjectImage({
        projectMembers: [],
        currentUserId: 42,
        canManageOrganization: true,
      })
    ).toBe(true)

    expect(
      canManageProjectImage({
        projectMembers: [],
        currentUserId: 42,
        currentUserRoles: ["ROLE_ADMIN"],
      })
    ).toBe(true)
  })

  it("allows EDITOR and above (including SCRUM_MASTER and DEVELOPER) to manage project reports", () => {
    for (const role of [
      "CREATOR",
      "ADMIN",
      "PRODUCT_OWNER",
      "SCRUM_MASTER",
      "DEVELOPER",
      "EDITOR",
    ] as const) {
      expect(
        canManageProjectReports({
          projectMembers: [createMember(42, role)],
          currentUserId: 42,
        })
      ).toBe(true)
    }

    for (const role of ["MEMBER", "VIEWER", null] as const) {
      expect(
        canManageProjectReports({
          projectMembers: [createMember(42, role)],
          currentUserId: 42,
        })
      ).toBe(false)
    }

    expect(
      canManageProjectReports({
        projectMembers: [createMember(42, "SCRUM_MASTER", true)],
        currentUserId: 42,
      })
    ).toBe(false)

    expect(
      canManageProjectReports({
        projectMembers: [],
        currentUserId: 42,
        canManageOrganization: true,
      })
    ).toBe(true)

    expect(
      canManageProjectReports({
        projectMembers: [],
        currentUserId: 42,
        currentUserRoles: ["ROLE_ADMIN"],
      })
    ).toBe(true)
  })
})
