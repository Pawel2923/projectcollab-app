import { describe, expect, it } from "vitest"
import { IssueMapper } from "./issue.mapper"

describe("IssueMapper", () => {
  it("maps an API Platform Issue DTO with IRI status and assignees without numeric id", () => {
    const issue = IssueMapper.toBoardIssue({
      "@id": "/core-api/issues/101",
      id: 101,
      key: "WEB-1",
      title: "Build Kanban board",
      description: "Drag and drop cards",
      status: "/core-api/issue_statuses/2",
      type: "/core-api/issue_types/1",
      resolution: null,
      priority: "HIGH",
      estimated: 180,
      loggedTime: 60,
      startDate: "2026-12-01T08:00:00+00:00",
      endDate: "2026-12-10T16:00:00Z",
      createdAt: "2026-12-01T07:00:00Z",
      reporter: {
        "@id": "/core-api/users/42",
        email: "john@example.com",
        username: "John Doe",
      },
      assignees: [
        {
          "@id": "/core-api/users/7",
          email: "anna@example.com",
          username: "Anna",
        },
        {
          "@id": "/core-api/users/8",
          email: "bob@example.com",
          username: null,
        },
      ],
      isArchived: false,
    })

    expect(issue.id).toBe(101)
    expect(issue.iri).toBe("/core-api/issues/101")
    expect(issue.statusId).toBe(2)
    expect(issue.statusIri).toBe("/core-api/issue_statuses/2")
    expect(issue.typeIri).toBe("/core-api/issue_types/1")
    expect(issue.resolutionIri).toBeNull()
    expect(issue.priority).toBe("high")
    expect(issue.estimatedMinutes).toBe(180)
    expect(issue.loggedMinutes).toBe(60)
    expect(issue.startDate).toBe("2026-12-01T08:00:00.000Z")
    expect(issue.endDate).toBe("2026-12-10T16:00:00Z")
    expect(issue.createdAt).toBe("2026-12-01T07:00:00Z")
    expect(issue.reporter).toEqual({
      id: 42,
      iri: "/core-api/users/42",
      email: "john@example.com",
      username: "John Doe",
    })
    expect(issue.assignees).toEqual([
      {
        id: 7,
        iri: "/core-api/users/7",
        email: "anna@example.com",
        username: "Anna",
      },
      {
        id: 8,
        iri: "/core-api/users/8",
        email: "bob@example.com",
        username: undefined,
      },
    ])
    expect(Object.isFrozen(issue)).toBe(true)
  })

  it("maps embedded object status and hydra:member collections for statuses, types, resolutions, and sprints", () => {
    const issues = IssueMapper.toBoardIssues({
      "hydra:member": [
        {
          id: 5,
          key: "WEB-5",
          title: "Fallback priority",
          status: { "@id": "/core-api/issue_statuses/3", id: 3, value: "Done" },
          priority: "unknown",
          createdAt: "2026-12-02T12:00:00Z",
        },
      ],
    })

    expect(issues).toHaveLength(1)
    expect(issues[0]?.statusId).toBe(3)
    expect(issues[0]?.statusIri).toBe("/core-api/issue_statuses/3")
    expect(issues[0]?.priority).toBe("medium")

    const statuses = IssueMapper.toIssueStatuses({
      member: [{ "@id": "/core-api/issue_statuses/1", value: "To Do" }],
    })
    expect(statuses).toEqual([
      { id: 1, iri: "/core-api/issue_statuses/1", value: "To Do" },
    ])

    const types = IssueMapper.toIssueTypes({
      member: [{ id: 4, value: "Bug" }],
    })
    expect(types).toEqual([
      { id: 4, iri: "/core-api/issue_types/4", value: "Bug" },
    ])

    const resolutions = IssueMapper.toIssueResolutions({
      member: [{ "@id": "/core-api/resolutions/2", id: 2, value: "Fixed" }],
    })
    expect(resolutions).toEqual([
      { id: 2, iri: "/core-api/resolutions/2", value: "Fixed" },
    ])

    const sprints = IssueMapper.toProjectSprints({
      member: [
        {
          "@id": "/core-api/sprints/9",
          id: 9,
          name: "Sprint 1",
          goal: "Ship Kanban",
          status: "started",
          isArchived: false,
          startDate: "2026-12-01T09:00:00Z",
          endDate: "2026-12-15T17:00:00Z",
        },
      ],
    })
    expect(sprints).toEqual([
      {
        id: 9,
        iri: "/core-api/sprints/9",
        name: "Sprint 1",
        goal: "Ship Kanban",
        status: "started",
        isArchived: false,
        startDate: "2026-12-01T09:00:00Z",
        endDate: "2026-12-15T17:00:00Z",
      },
    ])
  })
})
