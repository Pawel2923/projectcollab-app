import { describe, expect, it } from "vitest"
import { IssueMapper } from "./issue.mapper"

describe("IssueMapper (details & comments)", () => {
  it("maps ApiIssueDto with project and updatedAt into frozen IssueDetail", () => {
    const detail = IssueMapper.toIssueDetail({
      "@id": "/core-api/issues/42",
      id: 42,
      key: "APP-42",
      title: "Fix login",
      description: "Details",
      status: {
        "@id": "/core-api/issue_statuses/3",
        id: 3,
        value: "In Progress",
      },
      type: "/core-api/issue_types/2",
      resolution: "/core-api/resolutions/1",
      priority: "critical",
      estimated: 120,
      loggedTime: 45,
      startDate: "2026-05-01T09:00:00Z",
      endDate: "2026-05-02T17:00:00Z",
      createdAt: "2026-05-01T08:00:00Z",
      updatedAt: "2026-05-01T12:00:00Z",
      project: "/core-api/projects/7",
      reporter: {
        "@id": "/core-api/users/5",
        id: 5,
        email: "rep@example.com",
        username: "rep",
      },
      assignees: [
        {
          "@id": "/core-api/users/8",
          id: 8,
          email: "dev@example.com",
          username: "dev",
        },
      ],
      isArchived: false,
    })

    expect(Object.isFrozen(detail)).toBe(true)
    expect(detail.projectId).toBe(7)
    expect(detail.updatedAt).toBe("2026-05-01T12:00:00Z")
    expect(detail.statusId).toBe(3)
    expect(detail.priority).toBe("critical")
    expect(detail.reporter?.id).toBe(5)
    expect(detail.assignees).toHaveLength(1)
  })

  it("maps Hydra comment collection into frozen IssueComment list", () => {
    const comments = IssueMapper.toIssueComments({
      member: [
        {
          "@id": "/core-api/comments/99",
          id: 99,
          content: "Looks good!",
          createdAt: "2026-05-01T10:00:00Z",
          updatedAt: "2026-05-01T11:00:00Z",
          isArchived: false,
          commenter: {
            "@id": "/core-api/users/5",
            id: 5,
            email: "rep@example.com",
            username: "rep",
          },
        },
      ],
    })

    expect(comments).toHaveLength(1)
    expect(comments[0]?.id).toBe(99)
    expect(comments[0]?.content).toBe("Looks good!")
    expect(comments[0]?.commenter?.id).toBe(5)
    expect(comments[0]?.updatedAt).toBe("2026-05-01T11:00:00Z")
  })
})
