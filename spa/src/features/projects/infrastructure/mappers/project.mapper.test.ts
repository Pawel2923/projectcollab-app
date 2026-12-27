import { describe, expect, it } from "vitest"
import { ProjectMapper } from "./project.mapper"

describe("ProjectMapper", () => {
  it("maps paginated JSON-LD project collections with organization IDs from IRI or object", () => {
    const result = ProjectMapper.toPaginatedProjects(
      {
        member: [
          {
            "@id": "/core-api/projects/11",
            id: 11,
            name: "Web Platform",
            organization: "/core-api/organizations/5",
            isArchived: false,
            projectMembers: [
              "/core-api/project_members/1",
              "/core-api/project_members/2",
            ],
          },
          {
            "@id": "/core-api/projects/12",
            id: 12,
            name: "Mobile App",
            organization: { "@id": "/core-api/organizations/5", id: 5 },
            projectMembers: [{ "@id": "/core-api/project_members/3" }],
          },
        ],
        totalItems: 14,
      },
      1,
      12
    )

    expect(result).toEqual({
      items: [
        {
          id: 11,
          organizationId: 5,
          name: "Web Platform",
          isArchived: false,
          memberCount: 2,
        },
        {
          id: 12,
          organizationId: 5,
          name: "Mobile App",
          isArchived: false,
          memberCount: 1,
        },
      ],
      totalItems: 14,
      page: 1,
      itemsPerPage: 12,
    })
  })

  it("maps project members with validated UTC joinedAt timestamps and normalized roles", () => {
    const members = ProjectMapper.toProjectMembers({
      "hydra:member": [
        {
          "@id": "/core-api/project_members/101",
          id: 101,
          project: "/core-api/projects/11",
          member: {
            id: 42,
            email: "alice@example.com",
            username: "Alice",
          },
          role: { value: "PRODUCT_OWNER" },
          isBlocked: false,
          joinedAt: "2026-10-01T10:00:00Z",
        },
        {
          "@id": "/core-api/project_members/102",
          id: 102,
          project: "/core-api/projects/11",
          member: {
            id: 43,
            email: "bob@example.com",
            username: null,
          },
          role: { value: "UNKNOWN_ROLE" },
          isBlocked: true,
          joinedAt: "2026-10-02T12:00:00+00:00",
        },
      ],
    })

    expect(members).toEqual([
      {
        id: 101,
        projectId: 11,
        member: { id: 42, email: "alice@example.com", username: "Alice" },
        role: "PRODUCT_OWNER",
        isBlocked: false,
        joinedAt: "2026-10-01T10:00:00Z",
      },
      {
        id: 102,
        projectId: 11,
        member: { id: 43, email: "bob@example.com", username: undefined },
        role: null,
        isBlocked: true,
        joinedAt: "2026-10-02T12:00:00.000Z",
      },
    ])
  })

  it("extracts project member user ID from @id IRI when numeric id is omitted", () => {
    const members = ProjectMapper.toProjectMembers({
      member: [
        {
          "@id": "/core-api/project_members/201",
          id: 201,
          project: "/core-api/projects/11",
          member: {
            "@id": "/core-api/users/42",
            email: "self@example.com",
            username: "Self User",
          },
          role: { value: "CREATOR" },
          isBlocked: false,
          joinedAt: "2026-10-01T10:00:00Z",
        },
      ],
    })

    expect(members[0]?.member.id).toBe(42)
  })

  it("maps project overview issues, statuses, and sprints from JSON-LD responses", () => {
    const snapshot = ProjectMapper.toOverviewSnapshot(
      {
        member: [
          {
            "@id": "/core-api/issues/101",
            id: 101,
            key: "WEB-1",
            title: "Build dashboard",
            status: "/core-api/issue_statuses/2",
            priority: "HIGH",
            estimated: 180,
            loggedTime: 90,
            startDate: "2026-12-01T08:00:00Z",
            endDate: "2026-12-10T15:00:00Z",
            issueSprints: [
              {
                "@id": "/core-api/issue_sprints/1",
                sprint: "/core-api/sprints/10",
                isArchived: false,
              },
              {
                "@id": "/core-api/issue_sprints/2",
                sprint: { "@id": "/core-api/sprints/20", id: 20 },
                isArchived: true,
              },
            ],
          },
          {
            "@id": "/core-api/issues/102",
            id: 102,
            key: "WEB-2",
            title: "Fix crash",
            status: { "@id": "/core-api/issue_statuses/3", value: "Gotowe" },
            priority: "critical",
            estimated: null,
            loggedTime: null,
            startDate: null,
            endDate: null,
          },
        ],
      },
      {
        member: [
          {
            "@id": "/core-api/issue_statuses/2",
            id: 2,
            value: "W trakcie",
          },
          {
            "@id": "/core-api/issue_statuses/3",
            id: 3,
            value: "Gotowe",
          },
        ],
      },
      {
        member: [
          {
            "@id": "/core-api/sprints/10",
            id: 10,
            name: "Sprint 1",
            isArchived: false,
            startDate: "2026-12-01T00:00:00Z",
            endDate: "2026-12-14T23:59:59Z",
          },
          {
            "@id": "/core-api/sprints/20",
            name: "Archived Sprint",
            isArchived: true,
            startDate: null,
            endDate: null,
          },
        ],
      }
    )

    expect(snapshot).toEqual({
      issues: [
        {
          id: 101,
          key: "WEB-1",
          title: "Build dashboard",
          statusIri: "/core-api/issue_statuses/2",
          statusName: undefined,
          priority: "high",
          estimatedMinutes: 180,
          loggedMinutes: 90,
          startDate: "2026-12-01T08:00:00Z",
          endDate: "2026-12-10T15:00:00Z",
          sprintIds: [10],
        },
        {
          id: 102,
          key: "WEB-2",
          title: "Fix crash",
          statusIri: "/core-api/issue_statuses/3",
          statusName: "Gotowe",
          priority: "critical",
          estimatedMinutes: 0,
          loggedMinutes: 0,
          startDate: null,
          endDate: null,
          sprintIds: [],
        },
      ],
      statuses: [
        { id: 2, iri: "/core-api/issue_statuses/2", value: "W trakcie" },
        { id: 3, iri: "/core-api/issue_statuses/3", value: "Gotowe" },
      ],
      sprints: [
        {
          id: 10,
          iri: "/core-api/sprints/10",
          name: "Sprint 1",
          isArchived: false,
          startDate: "2026-12-01T00:00:00Z",
          endDate: "2026-12-14T23:59:59Z",
        },
        {
          id: 20,
          iri: "/core-api/sprints/20",
          name: "Archived Sprint",
          isArchived: true,
          startDate: null,
          endDate: null,
        },
      ],
    })
  })

  it("maps optional imageVersion and imageUrl on project DTO", () => {
    const project = ProjectMapper.toProject({
      id: 42,
      name: "Web Platform",
      organization: "/core-api/organizations/5",
      isArchived: false,
      imageVersion: "0123456789abcdef",
      imageUrl: "/core-api/projects/42/image?v=0123456789abcdef",
    })

    expect(project).toEqual({
      id: 42,
      organizationId: 5,
      name: "Web Platform",
      isArchived: false,
      memberCount: 0,
      imageVersion: "0123456789abcdef",
      imageUrl: "/core-api/projects/42/image?v=0123456789abcdef",
    })
  })
})
