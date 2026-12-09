import { describe, expect, it } from "vitest"
import type { ProjectMember, ProjectRoleValue } from "@/features/projects"
import type { UtcIsoString } from "@/shared/datetime"
import type { ProjectSprint } from "../models/issue"
import {
  canAssignIssuesToSprint,
  canActivateSprintStatus,
  canManageProjectSprints,
  hasActiveProjectSprint,
  segregateSprintsByStatus,
} from "./sprints"

function makeSprint(overrides: Partial<ProjectSprint> = {}): ProjectSprint {
  return {
    id: 1,
    iri: "/core-api/sprints/1",
    name: "Sprint 1",
    goal: "Deliver core features",
    status: "created",
    isArchived: false,
    startDate: "2026-06-01T08:00:00.000Z" as UtcIsoString,
    endDate: "2026-06-14T18:00:00.000Z" as UtcIsoString,
    createdAt: "2026-05-20T10:00:00.000Z" as UtcIsoString,
    updatedAt: null,
    ...overrides,
  }
}

function makeMember(
  userId: number,
  role: ProjectRoleValue | null,
  isBlocked: boolean = false
): ProjectMember {
  return {
    id: userId * 10,
    projectId: 11,
    role,
    isBlocked,
    joinedAt: "2026-01-01T00:00:00.000Z" as UtcIsoString,
    member: {
      id: userId,
      email: `user${userId}@example.com`,
      username: `user${userId}`,
    },
  }
}

describe("segregateSprintsByStatus", () => {
  it("groups non-archived sprints by status and places archived sprints into archived regardless of status", () => {
    const started = makeSprint({ id: 1, status: "started", isArchived: false })
    const created = makeSprint({ id: 2, status: "created", isArchived: false })
    const completed = makeSprint({
      id: 3,
      status: "completed",
      isArchived: false,
    })
    const archivedStarted = makeSprint({
      id: 4,
      status: "started",
      isArchived: true,
    })
    const archivedCreated = makeSprint({
      id: 5,
      status: "created",
      isArchived: true,
    })

    const result = segregateSprintsByStatus([
      started,
      created,
      completed,
      archivedStarted,
      archivedCreated,
    ])

    expect(result.started).toEqual([started])
    expect(result.created).toEqual([created])
    expect(result.completed).toEqual([completed])
    expect(result.archived).toEqual([archivedStarted, archivedCreated])
  })
})

describe("hasActiveProjectSprint", () => {
  it("returns true only when there is a non-archived started sprint", () => {
    expect(hasActiveProjectSprint([])).toBe(false)
    expect(
      hasActiveProjectSprint([
        makeSprint({ id: 1, status: "started", isArchived: true }),
        makeSprint({ id: 2, status: "created", isArchived: false }),
      ])
    ).toBe(false)
    expect(
      hasActiveProjectSprint([
        makeSprint({ id: 3, status: "started", isArchived: false }),
      ])
    ).toBe(true)
  })
})

describe("canActivateSprintStatus", () => {
  it("prevents activating an archived sprint or another sprint when one is already active", () => {
    const created = makeSprint({ id: 1, status: "created", isArchived: false })
    const started = makeSprint({ id: 2, status: "started", isArchived: false })
    const archived = makeSprint({ id: 3, status: "created", isArchived: true })

    expect(canActivateSprintStatus(created, false)).toBe(true)
    expect(canActivateSprintStatus(created, true)).toBe(false)
    expect(canActivateSprintStatus(started, true)).toBe(true)
    expect(canActivateSprintStatus(archived, false)).toBe(false)
  })
})

describe("canAssignIssuesToSprint", () => {
  it("allows created and active sprints but rejects completed or archived sprints", () => {
    expect(canAssignIssuesToSprint(makeSprint({ status: "created" }))).toBe(
      true
    )
    expect(canAssignIssuesToSprint(makeSprint({ status: "started" }))).toBe(
      true
    )
    expect(canAssignIssuesToSprint(makeSprint({ status: "completed" }))).toBe(
      false
    )
    expect(
      canAssignIssuesToSprint(
        makeSprint({ status: "started", isArchived: true })
      )
    ).toBe(false)
  })
})

describe("canManageProjectSprints", () => {
  it("grants access to ROLE_ADMIN and organization managers", () => {
    expect(
      canManageProjectSprints({
        projectMembers: [],
        currentUserId: 1,
        currentUserRoles: ["ROLE_ADMIN"],
      })
    ).toBe(true)

    expect(
      canManageProjectSprints({
        projectMembers: [],
        currentUserId: 1,
        canManageOrganization: true,
      })
    ).toBe(true)
  })

  it("grants access to CREATOR, PRODUCT_OWNER, ADMIN, and SCRUM_MASTER members", () => {
    const allowed: ProjectRoleValue[] = [
      "CREATOR",
      "PRODUCT_OWNER",
      "ADMIN",
      "SCRUM_MASTER",
    ]
    for (const role of allowed) {
      expect(
        canManageProjectSprints({
          projectMembers: [makeMember(5, role)],
          currentUserId: 5,
        })
      ).toBe(true)
    }
  })

  it("denies access to DEVELOPER, EDITOR, MEMBER, VIEWER, blocked members, and non-members", () => {
    const denied: ProjectRoleValue[] = [
      "DEVELOPER",
      "EDITOR",
      "MEMBER",
      "VIEWER",
    ]
    for (const role of denied) {
      expect(
        canManageProjectSprints({
          projectMembers: [makeMember(5, role)],
          currentUserId: 5,
        })
      ).toBe(false)
    }

    expect(
      canManageProjectSprints({
        projectMembers: [makeMember(5, "ADMIN", true)],
        currentUserId: 5,
      })
    ).toBe(false)

    expect(
      canManageProjectSprints({
        projectMembers: [makeMember(9, "ADMIN")],
        currentUserId: 5,
      })
    ).toBe(false)
  })
})
