import { describe, expect, it } from "vitest"
import type { ProjectMember } from "@/features/projects"
import type { UtcIsoString } from "@/shared/datetime"
import type { IssueComment } from "../models/issue"
import {
  canCreateIssueComment,
  canDeleteProjectIssue,
  canManageIssueComment,
} from "./issue-permissions"

function createMember(
  id: number,
  role: ProjectMember["role"],
  isBlocked = false
): ProjectMember {
  return {
    id,
    projectId: 11,
    member: {
      id,
      email: `user${id}@example.com`,
      username: `user${id}`,
    },
    role,
    isBlocked,
    joinedAt: "2026-01-01T10:00:00Z" as UtcIsoString,
  }
}

function createComment(commenterId: number | null): IssueComment {
  return {
    id: 1,
    iri: "/core-api/comments/1",
    content: "Test comment",
    createdAt: "2026-01-01T10:00:00Z" as UtcIsoString,
    updatedAt: null,
    isArchived: false,
    commenter:
      commenterId === null
        ? null
        : {
            id: commenterId,
            iri: `/core-api/users/${commenterId}`,
            email: `user${commenterId}@example.com`,
          },
  }
}

describe("issue-permissions", () => {
  it("allows project EDITOR and above, org managers, or ROLE_ADMIN to delete issues", () => {
    for (const role of [
      "CREATOR",
      "PRODUCT_OWNER",
      "ADMIN",
      "SCRUM_MASTER",
      "DEVELOPER",
      "EDITOR",
    ] as const) {
      expect(
        canDeleteProjectIssue({
          projectMembers: [createMember(1, role)],
          currentUserId: 1,
        })
      ).toBe(true)
    }

    expect(
      canDeleteProjectIssue({
        projectMembers: [createMember(2, "MEMBER")],
        currentUserId: 2,
      })
    ).toBe(false)

    expect(
      canDeleteProjectIssue({
        projectMembers: [createMember(2, "VIEWER")],
        currentUserId: 2,
      })
    ).toBe(false)

    expect(
      canDeleteProjectIssue({
        projectMembers: [createMember(3, "ADMIN", true)],
        currentUserId: 3,
      })
    ).toBe(false)

    expect(
      canDeleteProjectIssue({
        projectMembers: [],
        currentUserId: 4,
        canManageOrganization: true,
      })
    ).toBe(true)

    expect(
      canDeleteProjectIssue({
        projectMembers: [],
        currentUserId: 5,
        currentUserRoles: ["ROLE_ADMIN"],
      })
    ).toBe(true)
  })

  it("allows MEMBER and above (excluding VIEWER) to create comments", () => {
    expect(
      canCreateIssueComment({
        projectMembers: [createMember(1, "MEMBER")],
        currentUserId: 1,
      })
    ).toBe(true)

    expect(
      canCreateIssueComment({
        projectMembers: [createMember(2, "VIEWER")],
        currentUserId: 2,
      })
    ).toBe(false)

    expect(
      canCreateIssueComment({
        projectMembers: [createMember(3, "MEMBER", true)],
        currentUserId: 3,
      })
    ).toBe(false)
  })

  it("allows comment authors and project/org admins to manage comments, but not other developers", () => {
    const comment = createComment(10)

    expect(
      canManageIssueComment(
        {
          projectMembers: [createMember(10, "MEMBER")],
          currentUserId: 10,
        },
        comment
      )
    ).toBe(true)

    expect(
      canManageIssueComment(
        {
          projectMembers: [createMember(11, "DEVELOPER")],
          currentUserId: 11,
        },
        comment
      )
    ).toBe(false)

    expect(
      canManageIssueComment(
        {
          projectMembers: [createMember(12, "ADMIN")],
          currentUserId: 12,
        },
        comment
      )
    ).toBe(true)

    expect(
      canManageIssueComment(
        {
          projectMembers: [],
          currentUserId: 13,
          canManageOrganization: true,
        },
        comment
      )
    ).toBe(true)
  })
})
