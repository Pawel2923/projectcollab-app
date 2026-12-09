import { describe, expect, it } from "vitest"
import type { ProjectMember } from "@/features/projects"
import type { UtcIsoString } from "@/shared/datetime"
import type { BoardIssue, IssueStatus, ProjectSprint } from "../models/issue"
import {
  applyOptimisticIssueStatusMove,
  canCreateProjectIssues,
  canEditProjectIssues,
  findActiveProjectSprint,
  groupIssuesByStatus,
  orderIssueStatuses,
  reorderStatusIds,
  resolveIssueMoveTarget,
} from "./kanban-board"

const CREATED_AT = "2026-12-01T10:00:00.000Z" as UtcIsoString

const STATUSES: readonly IssueStatus[] = [
  { id: 1, iri: "/core-api/issue_statuses/1", value: "Do zrobienia" },
  { id: 2, iri: "/core-api/issue_statuses/2", value: "W trakcie" },
  { id: 3, iri: "/core-api/issue_statuses/3", value: "Gotowe" },
]

function makeIssue(overrides: Partial<BoardIssue> = {}): BoardIssue {
  return {
    id: 101,
    iri: "/core-api/issues/101",
    key: "WEB-1",
    title: "Build Kanban",
    description: null,
    statusIri: "/core-api/issue_statuses/1",
    statusId: 1,
    typeIri: "/core-api/issue_types/1",
    resolutionIri: null,
    priority: "high",
    estimatedMinutes: 120,
    loggedMinutes: 0,
    startDate: null,
    endDate: null,
    createdAt: CREATED_AT,
    reporter: null,
    assignees: [],
    parentIssueIri: null,
    sprintAssignments: [],
    isArchived: false,
    ...overrides,
  }
}

describe("kanban-board domain service", () => {
  it("groups active issues into columns matching status order and excludes archived issues", () => {
    const issues: readonly BoardIssue[] = [
      makeIssue({
        id: 1,
        statusId: 1,
        statusIri: "/core-api/issue_statuses/1",
      }),
      makeIssue({
        id: 2,
        statusId: 2,
        statusIri: "/core-api/issue_statuses/2",
      }),
      makeIssue({
        id: 3,
        statusId: 1,
        statusIri: "/core-api/issue_statuses/1",
        isArchived: true,
      }),
    ]

    const columns = groupIssuesByStatus(STATUSES, issues)

    expect(columns).toHaveLength(3)
    expect(columns[0]?.status.value).toBe("Do zrobienia")
    expect(columns[0]?.issues.map((i) => i.id)).toEqual([1])
    expect(columns[1]?.status.value).toBe("W trakcie")
    expect(columns[1]?.issues.map((i) => i.id)).toEqual([2])
    expect(columns[2]?.status.value).toBe("Gotowe")
    expect(columns[2]?.issues).toEqual([])
  })

  it("resolves valid status move targets and ignores no-op or unknown drops", () => {
    const issues = [
      makeIssue({
        id: 101,
        iri: "/core-api/issues/101",
        statusId: 1,
        statusIri: "/core-api/issue_statuses/1",
      }),
    ]

    expect(
      resolveIssueMoveTarget(
        issues,
        STATUSES,
        "/core-api/issues/101",
        "/core-api/issue_statuses/2"
      )
    ).toEqual({
      issueId: 101,
      targetStatus: STATUSES[1],
    })

    // Same status -> no-op
    expect(
      resolveIssueMoveTarget(
        issues,
        STATUSES,
        "/core-api/issues/101",
        "/core-api/issue_statuses/1"
      )
    ).toBeNull()

    // Unknown status or issue -> null
    expect(
      resolveIssueMoveTarget(
        issues,
        STATUSES,
        "/core-api/issues/999",
        "/core-api/issue_statuses/2"
      )
    ).toBeNull()
    expect(
      resolveIssueMoveTarget(
        issues,
        STATUSES,
        "/core-api/issues/101",
        "/core-api/issue_statuses/999"
      )
    ).toBeNull()
  })

  it("applies optimistic issue status move without mutating original array", () => {
    const original = [
      makeIssue({
        id: 101,
        statusId: 1,
        statusIri: "/core-api/issue_statuses/1",
      }),
      makeIssue({
        id: 102,
        statusId: 1,
        statusIri: "/core-api/issue_statuses/1",
      }),
    ]

    const next = applyOptimisticIssueStatusMove(original, 101, STATUSES[2]!)

    expect(next[0]?.statusId).toBe(3)
    expect(next[0]?.statusIri).toBe("/core-api/issue_statuses/3")
    expect(next[1]?.statusId).toBe(1)
    expect(original[0]?.statusId).toBe(1)
  })

  it("checks project issue edit permissions consistently with backend IssueVoter", () => {
    const members: readonly ProjectMember[] = [
      {
        id: 1,
        projectId: 11,
        member: { id: 10, email: "dev@example.com", username: "Dev" },
        role: "DEVELOPER",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
      {
        id: 2,
        projectId: 11,
        member: { id: 20, email: "editor@example.com", username: "Editor" },
        role: "EDITOR",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
      {
        id: 3,
        projectId: 11,
        member: { id: 30, email: "member@example.com", username: "Member" },
        role: "MEMBER",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
      {
        id: 4,
        projectId: 11,
        member: { id: 40, email: "viewer@example.com", username: "Viewer" },
        role: "VIEWER",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
      {
        id: 5,
        projectId: 11,
        member: { id: 50, email: "blocked@example.com", username: "Blocked" },
        role: "ADMIN",
        isBlocked: true,
        joinedAt: CREATED_AT,
      },
    ]

    expect(
      canEditProjectIssues({ projectMembers: members, currentUserId: 10 })
    ).toBe(true)
    expect(
      canEditProjectIssues({ projectMembers: members, currentUserId: 20 })
    ).toBe(true)
    expect(
      canEditProjectIssues({ projectMembers: members, currentUserId: 30 })
    ).toBe(false)
    expect(
      canEditProjectIssues({ projectMembers: members, currentUserId: 40 })
    ).toBe(false)
    expect(
      canEditProjectIssues({ projectMembers: members, currentUserId: 50 })
    ).toBe(false)
    expect(
      canEditProjectIssues({
        projectMembers: members,
        currentUserId: 99,
        currentUserRoles: ["ROLE_ADMIN"],
      })
    ).toBe(true)
    expect(
      canEditProjectIssues({
        projectMembers: members,
        currentUserId: 30,
        canManageOrganization: true,
      })
    ).toBe(true)
  })

  it("checks project issue creation permissions matching IssueVoter (DEVELOPER+ only)", () => {
    const members: readonly ProjectMember[] = [
      {
        id: 1,
        projectId: 11,
        member: { id: 10, email: "dev@example.com", username: "Dev" },
        role: "DEVELOPER",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
      {
        id: 2,
        projectId: 11,
        member: { id: 20, email: "editor@example.com", username: "Editor" },
        role: "EDITOR",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
      {
        id: 3,
        projectId: 11,
        member: { id: 30, email: "member@example.com", username: "Member" },
        role: "MEMBER",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
      {
        id: 4,
        projectId: 11,
        member: { id: 40, email: "viewer@example.com", username: "Viewer" },
        role: "VIEWER",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
      {
        id: 5,
        projectId: 11,
        member: { id: 50, email: "blocked@example.com", username: "Blocked" },
        role: "ADMIN",
        isBlocked: true,
        joinedAt: CREATED_AT,
      },
      {
        id: 6,
        projectId: 11,
        member: { id: 60, email: "po@example.com", username: "PO" },
        role: "PRODUCT_OWNER",
        isBlocked: false,
        joinedAt: CREATED_AT,
      },
    ]

    expect(
      canCreateProjectIssues({ projectMembers: members, currentUserId: 10 })
    ).toBe(true)
    expect(
      canCreateProjectIssues({ projectMembers: members, currentUserId: 60 })
    ).toBe(true)
    expect(
      canCreateProjectIssues({ projectMembers: members, currentUserId: 20 })
    ).toBe(false)
    expect(
      canCreateProjectIssues({ projectMembers: members, currentUserId: 30 })
    ).toBe(false)
    expect(
      canCreateProjectIssues({ projectMembers: members, currentUserId: 40 })
    ).toBe(false)
    expect(
      canCreateProjectIssues({ projectMembers: members, currentUserId: 50 })
    ).toBe(false)
    expect(
      canCreateProjectIssues({ projectMembers: members, currentUserId: null })
    ).toBe(false)
    expect(
      canCreateProjectIssues({
        projectMembers: members,
        currentUserId: 99,
        currentUserRoles: ["ROLE_ADMIN"],
      })
    ).toBe(true)
    expect(
      canCreateProjectIssues({
        projectMembers: members,
        currentUserId: 40,
        canManageOrganization: true,
      })
    ).toBe(true)
  })

  it("orders issue statuses according to preferred IDs, ignoring stale IDs and appending new ones", () => {
    const ordered = orderIssueStatuses(STATUSES, [3, 999, 1])

    expect(ordered.map((status) => status.id)).toEqual([3, 1, 2])
    expect(STATUSES.map((status) => status.id)).toEqual([1, 2, 3])
  })

  it("returns statuses unchanged when preferred order is empty", () => {
    expect(orderIssueStatuses(STATUSES, []).map((s) => s.id)).toEqual([1, 2, 3])
  })

  it("computes reordered status IDs when dragging an item onto another status", () => {
    expect(reorderStatusIds(STATUSES, 1, 3)).toEqual([2, 3, 1])
    expect(reorderStatusIds(STATUSES, 3, 1)).toEqual([3, 1, 2])
    expect(reorderStatusIds(STATUSES, 2, 2)).toEqual([1, 2, 3])
    expect(reorderStatusIds(STATUSES, 999, 1)).toEqual([1, 2, 3])
  })

  it("finds the active non-archived project sprint or returns null when none is started", () => {
    const sprints: readonly ProjectSprint[] = [
      {
        id: 1,
        iri: "/core-api/sprints/1",
        name: "Old archived",
        goal: null,
        status: "started",
        isArchived: true,
        startDate: CREATED_AT,
        endDate: CREATED_AT,
      },
      {
        id: 2,
        iri: "/core-api/sprints/2",
        name: "Sprint 2",
        goal: "Ship Kanban",
        status: "started",
        isArchived: false,
        startDate: CREATED_AT,
        endDate: CREATED_AT,
      },
      {
        id: 3,
        iri: "/core-api/sprints/3",
        name: "Sprint 3",
        goal: null,
        status: "created",
        isArchived: false,
        startDate: CREATED_AT,
        endDate: CREATED_AT,
      },
    ]

    expect(findActiveProjectSprint(sprints)?.id).toBe(2)
    expect(findActiveProjectSprint([sprints[0]!, sprints[2]!])).toBeNull()
    expect(findActiveProjectSprint([])).toBeNull()
  })
})
