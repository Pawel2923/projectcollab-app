import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import type { ProjectMember, ProjectRoleValue } from "../models/project"
import { canArchiveProject, canManageProject } from "./project-permissions"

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

  it("allows unblocked project CREATOR, ADMIN, PRODUCT_OWNER, and SCRUM_MASTER", () => {
    for (const role of [
      "CREATOR",
      "ADMIN",
      "PRODUCT_OWNER",
      "SCRUM_MASTER",
    ] as const) {
      expect(
        canManageProject({
          projectMembers: [createMember(42, role)],
          currentUserId: 42,
        })
      ).toBe(true)
    }
  })

  it("denies regular project roles, blocked managers, and anonymous users", () => {
    for (const role of [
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
  })
})
