import { describe, expect, it } from "vitest"
import type { ProjectMember, ProjectRoleValue } from "@/features/projects"
import type { UtcIsoString } from "@/shared/datetime"
import type { IssueSprintAssignment, ProjectSprint } from "../models/issue"
import {
  canAssignIssuesToSprint,
  canActivateSprintStatus,
  canManageProjectSprints,
  getAssignableProjectSprints,
  hasActiveProjectSprint,
  resolveIssueAssignedSprint,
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

function makeAssignment(
  overrides: Partial<IssueSprintAssignment> = {}
): IssueSprintAssignment {
  return {
    id: 100,
    sprintId: 1,
    sprintIri: "/core-api/sprints/1",
    isArchived: false,
    ...overrides,
  }
}

describe("resolveIssueAssignedSprint", () => {
  it("returns null when an issue has no active non-archived sprint assignments", () => {
    const activeSprint = makeSprint({ id: 1, status: "started" })
    const archivedSprint = makeSprint({
      id: 2,
      iri: "/core-api/sprints/2",
      status: "started",
      isArchived: true,
    })

    expect(resolveIssueAssignedSprint([], [activeSprint])).toBeNull()
    expect(
      resolveIssueAssignedSprint(
        [makeAssignment({ sprintId: 1, isArchived: true })],
        [activeSprint]
      )
    ).toBeNull()
    expect(
      resolveIssueAssignedSprint(
        [makeAssignment({ sprintId: 2, sprintIri: "/core-api/sprints/2" })],
        [archivedSprint]
      )
    ).toBeNull()
  })

  it("resolves an assigned sprint including completed non-archived sprints", () => {
    const completedSprint = makeSprint({
      id: 3,
      iri: "/core-api/sprints/3",
      name: "Sprint 3",
      status: "completed",
    })

    expect(
      resolveIssueAssignedSprint(
        [makeAssignment({ sprintId: 3, sprintIri: "/core-api/sprints/3" })],
        [completedSprint]
      )
    ).toEqual(completedSprint)
  })

  it("prioritizes started over created over completed when multiple non-archived assignments exist", () => {
    const completed = makeSprint({
      id: 1,
      iri: "/core-api/sprints/1",
      status: "completed",
    })
    const created = makeSprint({
      id: 2,
      iri: "/core-api/sprints/2",
      status: "created",
    })
    const started = makeSprint({
      id: 3,
      iri: "/core-api/sprints/3",
      status: "started",
    })

    expect(
      resolveIssueAssignedSprint(
        [
          makeAssignment({ id: 10, sprintId: 1, sprintIri: completed.iri }),
          makeAssignment({ id: 11, sprintId: 2, sprintIri: created.iri }),
          makeAssignment({ id: 12, sprintId: 3, sprintIri: started.iri }),
        ],
        [completed, created, started]
      )
    ).toEqual(started)

    expect(
      resolveIssueAssignedSprint(
        [
          makeAssignment({ id: 10, sprintId: 1, sprintIri: completed.iri }),
          makeAssignment({ id: 11, sprintId: 2, sprintIri: created.iri }),
        ],
        [completed, created]
      )
    ).toEqual(created)
  })
})

describe("getAssignableProjectSprints", () => {
  it("returns only non-archived started and created sprints with started sprints first", () => {
    const createdFirst = makeSprint({
      id: 1,
      iri: "/core-api/sprints/1",
      name: "Planned A",
      status: "created",
    })
    const completed = makeSprint({
      id: 2,
      iri: "/core-api/sprints/2",
      name: "Completed",
      status: "completed",
    })
    const started = makeSprint({
      id: 3,
      iri: "/core-api/sprints/3",
      name: "Active",
      status: "started",
    })
    const archived = makeSprint({
      id: 4,
      iri: "/core-api/sprints/4",
      name: "Archived",
      status: "created",
      isArchived: true,
    })
    const createdSecond = makeSprint({
      id: 5,
      iri: "/core-api/sprints/5",
      name: "Planned B",
      status: "created",
    })

    expect(
      getAssignableProjectSprints([
        createdFirst,
        completed,
        started,
        archived,
        createdSecond,
      ])
    ).toEqual([started, createdFirst, createdSecond])
  })
})
