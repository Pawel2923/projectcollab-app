import { describe, expect, it } from "vitest"
import { ChatMentionMapper } from "./chat-mention.mapper"

describe("ChatMentionMapper", () => {
  it("maps Hydra project collections and skips archived projects", () => {
    const projects = ChatMentionMapper.toProjects(
      {
        "hydra:member": [
          {
            "@id": "/core-api/projects/10",
            id: 10,
            name: "Platform",
            isArchived: false,
            organization: "/core-api/organizations/5",
          },
          {
            "@id": "/core-api/projects/11",
            id: 11,
            name: "Legacy",
            isArchived: true,
            organization: "/core-api/organizations/5",
          },
        ],
      },
      5
    )

    expect(projects).toEqual([
      {
        kind: "project",
        id: 10,
        organizationId: 5,
        name: "Platform",
      },
    ])
  })

  it("maps issues and enriches them with project metadata from project map or fallback projectId", () => {
    const projects = [
      { kind: "project" as const, id: 10, organizationId: 5, name: "Platform" },
    ]
    const projectMap = new Map(projects.map((p) => [p.id, p]))

    const issues = ChatMentionMapper.toIssues(
      {
        member: [
          {
            id: 101,
            key: "PLAT-12",
            title: "Fix reconnect",
            project: "/core-api/projects/10",
          },
          {
            id: 102,
            key: "PLAT-13",
            title: null,
          },
        ],
      },
      {
        organizationId: 5,
        fallbackProjectId: 10,
        projectsById: projectMap,
      }
    )

    expect(issues).toEqual([
      {
        kind: "issue",
        id: 101,
        key: "PLAT-12",
        title: "Fix reconnect",
        projectId: 10,
        projectName: "Platform",
        organizationId: 5,
      },
      {
        kind: "issue",
        id: 102,
        key: "PLAT-13",
        title: "",
        projectId: 10,
        projectName: "Platform",
        organizationId: 5,
      },
    ])
  })

  it("maps sprints with normalized UTC dates and project metadata", () => {
    const projects = [
      { kind: "project" as const, id: 10, organizationId: 5, name: "Platform" },
    ]
    const projectMap = new Map(projects.map((p) => [p.id, p]))

    const sprints = ChatMentionMapper.toSprints(
      {
        member: [
          {
            id: 201,
            name: "Sprint 1",
            startDate: "2026-12-01T00:00:00+00:00",
            endDate: "2026-12-14T23:59:59+00:00",
            project: "/core-api/projects/10",
          },
          {
            id: 202,
            name: "Sprint 2",
            startDate: "invalid-date",
            endDate: null,
            project: { id: 10 },
          },
        ],
      },
      {
        organizationId: 5,
        fallbackProjectId: 10,
        projectsById: projectMap,
      }
    )

    expect(sprints).toEqual([
      {
        kind: "sprint",
        id: 201,
        name: "Sprint 1",
        projectId: 10,
        projectName: "Platform",
        organizationId: 5,
        startDate: "2026-12-01T00:00:00.000Z",
        endDate: "2026-12-14T23:59:59.000Z",
      },
      {
        kind: "sprint",
        id: 202,
        name: "Sprint 2",
        projectId: 10,
        projectName: "Platform",
        organizationId: 5,
        startDate: null,
        endDate: null,
      },
    ])
  })
})
