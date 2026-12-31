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
      parentIssue: {
        "@id": "/core-api/issues/10",
        id: 10,
        key: "APP-10",
        title: "Epic parent",
      },
      children: [
        {
          "@id": "/core-api/issues/43",
          id: 43,
          key: "APP-43",
          title: "Subtask 1",
        },
      ],
      relatedIssues: [
        {
          "@id": "/core-api/issues/44",
          id: 44,
          key: "APP-44",
          title: "Related feature",
        },
      ],
      relatedByIssues: ["/core-api/issues/45"],
      attachments: [
        {
          "@id": "/core-api/attachments/7",
          type: "application/pdf",
          path: "c4f9b90e-65a1-4fd7-89a3-876543210000",
          originalName: "spec (2).pdf",
          pendingScan: false,
          uploadedAt: "2026-05-01T12:30:00Z",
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
    expect(detail.parentIssue).toEqual({
      id: 10,
      iri: "/core-api/issues/10",
      key: "APP-10",
      title: "Epic parent",
      isArchived: false,
    })
    expect(detail.children).toHaveLength(1)
    expect(detail.children[0]?.key).toBe("APP-43")
    expect(detail.relatedIssues).toHaveLength(1)
    expect(detail.relatedIssues[0]?.key).toBe("APP-44")
    expect(detail.relatedByIssues).toHaveLength(1)
    expect(detail.relatedByIssues[0]?.id).toBe(45)
    expect(detail.attachments).toHaveLength(1)
    expect(detail.attachments[0]).toEqual({
      id: 7,
      iri: "/core-api/attachments/7",
      type: "application/pdf",
      path: "c4f9b90e-65a1-4fd7-89a3-876543210000",
      filename: "spec (2).pdf",
      pendingScan: false,
      uploadedAt: "2026-05-01T12:30:00Z",
    })
  })

  it("maps pendingScan flag and falls back to path basename when originalName is absent", () => {
    const pending = IssueMapper.toIssueAttachment({
      "@id": "/core-api/attachments/8",
      id: 8,
      type: "application/gzip",
      path: "a1b2c3d4-uuid",
      originalName: "release.dockerbuild",
      pendingScan: true,
      uploadedAt: "2026-05-01T12:35:00Z",
    })
    const legacy = IssueMapper.toIssueAttachment({
      "@id": "/core-api/attachments/9",
      id: 9,
      type: "text/plain",
      path: "/media/legacy-notes.txt",
      uploadedAt: "2026-05-01T12:40:00Z",
    })

    expect(pending.filename).toBe("release.dockerbuild")
    expect(pending.pendingScan).toBe(true)
    expect(legacy.filename).toBe("legacy-notes.txt")
    expect(legacy.pendingScan).toBe(false)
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

  it("maps parentIssueIri on BoardIssue from string IRI, embedded object, or null", () => {
    const withStringParent = IssueMapper.toBoardIssue({
      id: 1,
      key: "APP-1",
      title: "Child from string",
      status: "/core-api/issue_statuses/1",
      createdAt: "2026-05-01T08:00:00Z",
      parentIssue: "/core-api/issues/10",
    })
    const withObjectParent = IssueMapper.toBoardIssue({
      id: 2,
      key: "APP-2",
      title: "Child from object",
      status: "/core-api/issue_statuses/1",
      createdAt: "2026-05-01T08:00:00Z",
      parentIssue: { "@id": "/core-api/issues/20", id: 20 },
    })
    const withoutParent = IssueMapper.toBoardIssue({
      id: 3,
      key: "APP-3",
      title: "Top level",
      status: "/core-api/issue_statuses/1",
      createdAt: "2026-05-01T08:00:00Z",
      parentIssue: null,
    })

    expect(withStringParent.parentIssueIri).toBe("/core-api/issues/10")
    expect(withObjectParent.parentIssueIri).toBe("/core-api/issues/20")
    expect(withoutParent.parentIssueIri).toBeNull()
  })

  it("maps issue sprint assignment identifiers from embedded API relations", () => {
    const issue = IssueMapper.toBoardIssue({
      id: 4,
      key: "APP-4",
      title: "Assigned issue",
      status: "/core-api/issue_statuses/1",
      createdAt: "2026-05-01T08:00:00Z",
      issueSprints: [
        {
          "@id": "/core-api/issue_sprints/27",
          id: 27,
          sprint: {
            "@id": "/core-api/sprints/8",
            id: 8,
          },
          isArchived: false,
        },
      ],
    })

    expect(issue.sprintAssignments).toEqual([
      {
        id: 27,
        sprintId: 8,
        sprintIri: "/core-api/sprints/8",
        isArchived: false,
      },
    ])
    expect(Object.isFrozen(issue.sprintAssignments)).toBe(true)
  })

  it("maps createdAt and updatedAt timestamps on ProjectSprint", () => {
    const sprint = IssueMapper.toProjectSprint({
      "@id": "/core-api/sprints/7",
      id: 7,
      name: "Sprint 7",
      goal: "Ship sprints view",
      status: "started",
      isArchived: false,
      startDate: "2026-06-01T08:00:00Z",
      endDate: "2026-06-14T18:00:00Z",
      createdAt: "2026-05-20T09:00:00Z",
      updatedAt: "2026-05-25T12:30:00Z",
    })

    expect(sprint.createdAt).toBe("2026-05-20T09:00:00Z")
    expect(sprint.updatedAt).toBe("2026-05-25T12:30:00Z")
  })
})
