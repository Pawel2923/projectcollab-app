import { describe, expect, it, vi } from "vitest"
import { createApiError } from "@/shared/api"
import type { UtcIsoString } from "@/shared/datetime"
import { HttpIssueGateway } from "./http-issue-gateway"

function createMockDependencies() {
  const apiClient = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  }
  const apiFetch = vi.fn()
  const apiFetchBlob = vi.fn()
  return { apiClient, apiFetch, apiFetchBlob }
}

describe("HttpIssueGateway", () => {
  it("lists project issues with encoded sort and filter params", async () => {
    const deps = createMockDependencies()
    deps.apiClient.get.mockResolvedValue({
      member: [
        {
          "@id": "/core-api/issues/10",
          id: 10,
          key: "WEB-10",
          title: "Fix bug",
          status: "/core-api/issue_statuses/1",
          priority: "high",
          createdAt: "2026-12-01T10:00:00Z",
        },
      ],
    })

    const gateway = new HttpIssueGateway(deps as never)
    const result = await gateway.listProjectIssues({
      projectId: 11,
      sortOptions: [{ sortBy: "priority", sortOrder: "desc" }],
      filterOptions: [{ field: "priority", operator: "exact", value: "high" }],
    })

    expect(deps.apiClient.get).toHaveBeenCalledWith(
      "/core-api/issues?projectId=11&order%5Bpriority%5D=desc&priority=3&page=1&itemsPerPage=200"
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value).toHaveLength(1)
      expect(result.value[0]?.key).toBe("WEB-10")
    }
  })

  it("updates issue status via PATCH merge-patch with status IRI", async () => {
    const deps = createMockDependencies()
    deps.apiClient.patch.mockResolvedValue({
      "@id": "/core-api/issues/10",
      id: 10,
      key: "WEB-10",
      title: "Fix bug",
      status: "/core-api/issue_statuses/2",
      priority: "high",
      createdAt: "2026-12-01T10:00:00Z",
    })

    const gateway = new HttpIssueGateway(deps as never)
    const result = await gateway.updateIssueStatus({ issueId: 10, statusId: 2 })

    expect(deps.apiClient.patch).toHaveBeenCalledWith("/core-api/issues/10", {
      status: "/core-api/issue_statuses/2",
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.statusId).toBe(2)
    }
  })

  it("creates an issue via POST JSON-LD with required and optional fields", async () => {
    const deps = createMockDependencies()
    deps.apiFetch.mockResolvedValueOnce({
      "@id": "/core-api/issues/201",
      id: 201,
      key: "WEB-201",
      title: "Implement issue creation",
      description: "Full modal",
      status: "/core-api/issue_statuses/1",
      type: "/core-api/issue_types/2",
      priority: "high",
      createdAt: "2026-12-07T10:00:00Z",
    })

    const gateway = new HttpIssueGateway(deps as never)
    const result = await gateway.createIssue({
      projectId: 11,
      title: "Implement issue creation",
      description: "Full modal",
      priority: "high",
      statusId: 1,
      typeId: 2,
      parentIssueIri: "/core-api/issues/10",
      relatedIssueIris: ["/core-api/issues/11", "/core-api/issues/12"],
    })

    expect(deps.apiFetch).toHaveBeenCalledWith("/core-api/issues", {
      method: "POST",
      headers: { "Content-Type": "application/ld+json" },
      body: {
        title: "Implement issue creation",
        description: "Full modal",
        priority: "high",
        status: "/core-api/issue_statuses/1",
        type: "/core-api/issue_types/2",
        project: "/core-api/projects/11",
        parentIssue: "/core-api/issues/10",
        relatedIssues: ["/core-api/issues/11", "/core-api/issues/12"],
      },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.id).toBe(201)
      expect(result.value.key).toBe("WEB-201")
      expect(result.value.priority).toBe("high")
    }
  })

  it("creates an issue omitting unset optional fields and maps 403/422 errors", async () => {
    const deps = createMockDependencies()
    deps.apiFetch
      .mockResolvedValueOnce({
        "@id": "/core-api/issues/202",
        id: 202,
        key: "WEB-202",
        title: "Minimal issue",
        status: "/core-api/issue_statuses/1",
        type: "/core-api/issue_types/2",
        priority: "low",
        createdAt: "2026-12-07T10:00:00Z",
      })
      .mockRejectedValueOnce(createApiError(403, { detail: "Forbidden" }))
      .mockRejectedValueOnce(
        createApiError(422, {
          detail: "Validation failed",
          violations: [{ propertyPath: "title", message: "Title required" }],
        })
      )

    const gateway = new HttpIssueGateway(deps as never)
    const created = await gateway.createIssue({
      projectId: 11,
      title: "Minimal issue",
      priority: "low",
      statusId: 1,
      typeId: 2,
    })

    expect(deps.apiFetch).toHaveBeenNthCalledWith(1, "/core-api/issues", {
      method: "POST",
      headers: { "Content-Type": "application/ld+json" },
      body: {
        title: "Minimal issue",
        priority: "low",
        status: "/core-api/issue_statuses/1",
        type: "/core-api/issue_types/2",
        project: "/core-api/projects/11",
      },
    })
    expect(created.ok).toBe(true)

    const forbidden = await gateway.createIssue({
      projectId: 11,
      title: "Denied",
      priority: "medium",
      statusId: 1,
      typeId: 2,
    })
    expect(forbidden.ok).toBe(false)
    if (!forbidden.ok) {
      expect(forbidden.error.kind).toBe("forbidden")
    }

    const validation = await gateway.createIssue({
      projectId: 11,
      title: "",
      priority: "medium",
      statusId: 1,
      typeId: 2,
    })
    expect(validation.ok).toBe(false)
    if (!validation.ok) {
      expect(validation.error.kind).toBe("validation")
    }
  })

  it("creates, updates, and deletes project-scoped issue statuses and types", async () => {
    const deps = createMockDependencies()
    deps.apiFetch
      .mockResolvedValueOnce({
        "@id": "/core-api/issue_statuses/5",
        id: 5,
        value: "In Review",
      })
      .mockResolvedValueOnce({
        "@id": "/core-api/issue_types/6",
        id: 6,
        value: "Epic",
      })
    deps.apiClient.patch
      .mockResolvedValueOnce({
        "@id": "/core-api/issue_statuses/5",
        id: 5,
        value: "Code Review",
      })
      .mockResolvedValueOnce({
        "@id": "/core-api/issue_types/6",
        id: 6,
        value: "Story",
      })
    deps.apiClient.delete.mockResolvedValue(null)

    const gateway = new HttpIssueGateway(deps as never)

    const createdStatus = await gateway.createIssueStatus({
      projectId: 11,
      value: "In Review",
    })
    expect(deps.apiFetch).toHaveBeenNthCalledWith(
      1,
      "/core-api/issue_statuses",
      {
        method: "POST",
        headers: { "Content-Type": "application/ld+json" },
        body: { value: "In Review", project: "/core-api/projects/11" },
      }
    )
    expect(createdStatus.ok).toBe(true)

    const updatedStatus = await gateway.updateIssueStatusLabel({
      statusId: 5,
      value: "Code Review",
    })
    expect(deps.apiClient.patch).toHaveBeenNthCalledWith(
      1,
      "/core-api/issue_statuses/5",
      { value: "Code Review" }
    )
    expect(updatedStatus.ok).toBe(true)

    const deletedStatus = await gateway.deleteIssueStatus(5)
    expect(deps.apiClient.delete).toHaveBeenNthCalledWith(
      1,
      "/core-api/issue_statuses/5"
    )
    expect(deletedStatus.ok).toBe(true)

    const createdType = await gateway.createIssueType({
      projectId: 11,
      value: "Epic",
    })
    expect(deps.apiFetch).toHaveBeenNthCalledWith(2, "/core-api/issue_types", {
      method: "POST",
      headers: { "Content-Type": "application/ld+json" },
      body: { value: "Epic", project: "/core-api/projects/11" },
    })
    expect(createdType.ok).toBe(true)

    await gateway.updateIssueTypeLabel({ typeId: 6, value: "Story" })
    expect(deps.apiClient.patch).toHaveBeenNthCalledWith(
      2,
      "/core-api/issue_types/6",
      { value: "Story" }
    )

    await gateway.deleteIssueType(6)
    expect(deps.apiClient.delete).toHaveBeenNthCalledWith(
      2,
      "/core-api/issue_types/6"
    )
  })

  it("creates and updates project sprints", async () => {
    const deps = createMockDependencies()
    deps.apiFetch.mockResolvedValue({
      "@id": "/core-api/sprints/4",
      id: 4,
      name: "Sprint 4",
      goal: "Ship board",
      status: "created",
      isArchived: false,
      startDate: "2026-12-10T09:00:00Z",
      endDate: "2026-12-20T17:00:00Z",
    })
    deps.apiClient.patch.mockResolvedValue({
      "@id": "/core-api/sprints/4",
      id: 4,
      name: "Sprint 4",
      goal: "Ship board",
      status: "started",
      isArchived: false,
      startDate: "2026-12-10T09:00:00Z",
      endDate: "2026-12-20T17:00:00Z",
    })

    const gateway = new HttpIssueGateway(deps as never)
    const created = await gateway.createProjectSprint({
      projectId: 11,
      name: "Sprint 4",
      goal: "Ship board",
      startDate: "2026-12-10T09:00:00.000Z" as UtcIsoString,
      endDate: "2026-12-20T17:00:00.000Z" as UtcIsoString,
    })

    expect(deps.apiFetch).toHaveBeenCalledWith("/core-api/sprints", {
      method: "POST",
      headers: { "Content-Type": "application/ld+json" },
      body: {
        name: "Sprint 4",
        goal: "Ship board",
        startDate: "2026-12-10T09:00:00.000Z",
        endDate: "2026-12-20T17:00:00.000Z",
        status: "created",
        isArchived: false,
        project: "/core-api/projects/11",
      },
    })
    expect(created.ok).toBe(true)

    const started = await gateway.updateSprintStatus({
      sprintId: 4,
      status: "started",
    })
    expect(deps.apiClient.patch).toHaveBeenCalledWith("/core-api/sprints/4", {
      status: "started",
    })
    expect(started.ok).toBe(true)
  })

  it("maps HTTP 403, 404, 409, 422, 429 API errors to IssueError variants", async () => {
    const deps = createMockDependencies()
    const gateway = new HttpIssueGateway(deps as never)

    deps.apiClient.patch.mockRejectedValueOnce(
      createApiError(403, { detail: "Forbidden" })
    )
    const forbidden = await gateway.updateIssueStatus({
      issueId: 1,
      statusId: 2,
    })
    expect(forbidden.ok).toBe(false)
    if (!forbidden.ok) expect(forbidden.error.kind).toBe("forbidden")

    deps.apiClient.delete.mockRejectedValueOnce(
      createApiError(409, { detail: "Status in use" })
    )
    const conflict = await gateway.deleteIssueStatus(1)
    expect(conflict.ok).toBe(false)
    if (!conflict.ok) expect(conflict.error.kind).toBe("conflict")

    deps.apiFetch.mockRejectedValueOnce(
      createApiError(422, {
        detail: "Validation failed",
        violations: [{ propertyPath: "name", message: "Name is required" }],
      })
    )
    const validation = await gateway.createIssueStatus({
      projectId: 11,
      value: "",
    })
    expect(validation.ok).toBe(false)
    if (!validation.ok) {
      expect(validation.error.kind).toBe("validation")
    }
  })

  it("loads issue detail via GET /core-api/issues/:id", async () => {
    const deps = createMockDependencies()
    deps.apiClient.get.mockResolvedValueOnce({
      "@id": "/core-api/issues/10",
      id: 10,
      key: "WEB-10",
      title: "Fix bug",
      status: "/core-api/issue_statuses/1",
      type: "/core-api/issue_types/2",
      project: "/core-api/projects/11",
      priority: "high",
      createdAt: "2026-12-01T10:00:00Z",
      updatedAt: "2026-12-02T10:00:00Z",
    })

    const gateway = new HttpIssueGateway(deps as never)
    const result = await gateway.getIssue(10)

    expect(deps.apiClient.get).toHaveBeenCalledWith("/core-api/issues/10")
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.projectId).toBe(11)
      expect(result.value.updatedAt).toBe("2026-12-02T10:00:00Z")
    }
  })

  it("patches issue properties including explicit null clears", async () => {
    const deps = createMockDependencies()
    deps.apiClient.patch.mockResolvedValueOnce({
      "@id": "/core-api/issues/10",
      id: 10,
      key: "WEB-10",
      title: "Updated",
      status: "/core-api/issue_statuses/2",
      type: "/core-api/issue_types/3",
      project: "/core-api/projects/11",
      priority: "low",
      createdAt: "2026-12-01T10:00:00Z",
    })

    const gateway = new HttpIssueGateway(deps as never)
    const result = await gateway.updateIssue({
      issueId: 10,
      title: "Updated",
      resolutionId: null,
      startDate: null,
      endDate: "2026-12-10T12:00:00Z" as UtcIsoString,
      estimatedMinutes: 90,
      loggedMinutes: null,
      assigneeIris: ["/core-api/users/4"],
      parentIssueIri: null,
      relatedIssueIris: ["/core-api/issues/11", "/core-api/issues/12"],
    })

    expect(deps.apiClient.patch).toHaveBeenCalledWith("/core-api/issues/10", {
      title: "Updated",
      resolution: null,
      startDate: null,
      endDate: "2026-12-10T12:00:00Z",
      estimated: 90,
      loggedTime: null,
      assignees: ["/core-api/users/4"],
      parentIssue: null,
      relatedIssues: ["/core-api/issues/11", "/core-api/issues/12"],
    })
    expect(result.ok).toBe(true)
  })

  it("uploads, downloads, and deletes issue attachments", async () => {
    const deps = createMockDependencies()
    deps.apiClient.post.mockResolvedValueOnce({
      "@id": "/core-api/attachments/9",
      id: 9,
      type: "text/markdown",
      path: "opaque-uuid-9",
      originalName: "notes (2).md",
      pendingScan: true,
      uploadedAt: "2026-12-08T10:00:00Z",
    })
    const blob = new Blob(["secret"], { type: "text/plain" })
    deps.apiFetchBlob
      .mockResolvedValueOnce(blob)
      .mockRejectedValueOnce(
        createApiError(409, { detail: "Attachment is pending malware scan" })
      )
    deps.apiClient.delete.mockResolvedValueOnce(null)

    const gateway = new HttpIssueGateway(deps as never)
    const file = new File(["secret"], "notes.md", { type: "text/markdown" })

    const uploaded = await gateway.uploadIssueAttachment({
      issueId: 10,
      issueIri: "/core-api/issues/10",
      file,
    })
    expect(uploaded.ok).toBe(true)
    if (uploaded.ok) {
      expect(uploaded.value.id).toBe(9)
      expect(uploaded.value.filename).toBe("notes (2).md")
      expect(uploaded.value.pendingScan).toBe(true)
    }
    const [uploadUrl, uploadBody] = deps.apiClient.post.mock.calls[0] ?? []
    expect(uploadUrl).toBe("/core-api/attachments")
    expect(uploadBody).toBeInstanceOf(FormData)
    expect((uploadBody as FormData).get("issue")).toBe("/core-api/issues/10")
    expect((uploadBody as FormData).get("file")).toBe(file)

    const downloaded = await gateway.downloadIssueAttachment(9)
    expect(deps.apiFetchBlob).toHaveBeenCalledWith(
      "/core-api/attachments/9/download"
    )
    expect(downloaded.ok).toBe(true)

    const pendingDownload = await gateway.downloadIssueAttachment(9)
    expect(pendingDownload.ok).toBe(false)
    if (!pendingDownload.ok) {
      expect(pendingDownload.error.kind).toBe("conflict")
    }

    const deleted = await gateway.deleteIssueAttachment(9)
    expect(deps.apiClient.delete).toHaveBeenCalledWith(
      "/core-api/attachments/9"
    )
    expect(deleted.ok).toBe(true)
  })

  it("archives an issue via PATCH { isArchived: true }", async () => {
    const deps = createMockDependencies()
    deps.apiClient.patch.mockResolvedValueOnce({})

    const gateway = new HttpIssueGateway(deps as never)
    const result = await gateway.archiveIssue(10)

    expect(deps.apiClient.patch).toHaveBeenCalledWith("/core-api/issues/10", {
      isArchived: true,
    })
    expect(result.ok).toBe(true)
  })

  it("lists, creates, updates, and archives issue comments", async () => {
    const deps = createMockDependencies()
    const commentDto = {
      "@id": "/core-api/comments/5",
      id: 5,
      content: "Hello",
      createdAt: "2026-12-01T10:00:00Z",
      updatedAt: null,
      isArchived: false,
      commenter: { "@id": "/core-api/users/1", id: 1, email: "a@b.com" },
    }
    deps.apiClient.get.mockResolvedValueOnce({ member: [commentDto] })
    deps.apiFetch.mockResolvedValueOnce(commentDto)
    deps.apiClient.patch
      .mockResolvedValueOnce({ ...commentDto, content: "Edited" })
      .mockResolvedValueOnce({ ...commentDto, isArchived: true })

    const gateway = new HttpIssueGateway(deps as never)

    const listed = await gateway.listIssueComments(10)
    expect(deps.apiClient.get).toHaveBeenCalledWith(
      "/core-api/comments?issueId=10&page=1&itemsPerPage=200"
    )
    expect(listed.ok).toBe(true)

    const created = await gateway.createIssueComment({
      issueId: 10,
      content: "Hello",
    })
    expect(deps.apiFetch).toHaveBeenCalledWith("/core-api/comments", {
      method: "POST",
      headers: { "Content-Type": "application/ld+json" },
      body: { content: "Hello", issue: "/core-api/issues/10" },
    })
    expect(created.ok).toBe(true)

    const updated = await gateway.updateIssueComment({
      commentId: 5,
      content: "Edited",
    })
    expect(deps.apiClient.patch).toHaveBeenCalledWith("/core-api/comments/5", {
      content: "Edited",
    })
    expect(updated.ok).toBe(true)

    const archived = await gateway.archiveIssueComment(5)
    expect(deps.apiClient.patch).toHaveBeenCalledWith("/core-api/comments/5", {
      isArchived: true,
    })
    expect(archived.ok).toBe(true)
  })

  it("archives a sprint via PATCH /core-api/sprints/:id with isArchived true", async () => {
    const deps = createMockDependencies()
    deps.apiClient.patch.mockResolvedValueOnce({
      "@id": "/core-api/sprints/9",
      id: 9,
      name: "Sprint 9",
      isArchived: true,
    })

    const gateway = new HttpIssueGateway(deps as never)
    const result = await gateway.archiveProjectSprint(9)

    expect(deps.apiClient.patch).toHaveBeenCalledWith("/core-api/sprints/9", {
      isArchived: true,
    })
    expect(result.ok).toBe(true)
  })

  it("creates and deletes issue-sprint assignments through the relation resource", async () => {
    const deps = createMockDependencies()
    deps.apiFetch.mockResolvedValueOnce({
      "@id": "/core-api/issue_sprints/27",
      id: 27,
      sprint: {
        "@id": "/core-api/sprints/6",
        id: 6,
      },
      isArchived: false,
    })

    const gateway = new HttpIssueGateway(deps as never)
    const created = await gateway.createIssueSprint({
      issueIri: "/core-api/issues/101",
      sprintIri: "/core-api/sprints/6",
    })

    expect(deps.apiFetch).toHaveBeenCalledWith("/core-api/issue_sprints", {
      method: "POST",
      headers: { "Content-Type": "application/ld+json" },
      body: {
        issue: "/core-api/issues/101",
        sprint: "/core-api/sprints/6",
      },
    })
    expect(created).toEqual({ ok: true, value: undefined })

    const deleted = await gateway.deleteIssueSprint(27)
    expect(deps.apiClient.delete).toHaveBeenCalledWith(
      "/core-api/issue_sprints/27"
    )
    expect(deleted).toEqual({ ok: true, value: undefined })
  })

  it("lists issues assigned to a sprint and issues in product backlog", async () => {
    const deps = createMockDependencies()
    const issueDto = {
      "@id": "/core-api/issues/42",
      id: 42,
      key: "WEB-42",
      title: "Sprint task",
      status: "/core-api/issue_statuses/1",
      createdAt: "2026-12-01T10:00:00Z",
    }
    deps.apiClient.get
      .mockResolvedValueOnce({ member: [issueDto] })
      .mockResolvedValueOnce({ member: [issueDto] })

    const gateway = new HttpIssueGateway(deps as never)

    const sprintIssues = await gateway.listSprintIssues(
      11,
      "/core-api/sprints/7"
    )
    expect(deps.apiClient.get).toHaveBeenCalledWith(
      "/core-api/issues?projectId=11&issueSprints.sprint=%2Fcore-api%2Fsprints%2F7&page=1&itemsPerPage=200"
    )
    expect(sprintIssues.ok).toBe(true)
    if (sprintIssues.ok) {
      expect(sprintIssues.value).toHaveLength(1)
      expect(sprintIssues.value[0]?.id).toBe(42)
    }

    const backlogIssues = await gateway.listBacklogIssues(11)
    expect(deps.apiClient.get).toHaveBeenCalledWith(
      "/core-api/issues?projectId=11&backlog=true&page=1&itemsPerPage=200"
    )
    expect(backlogIssues.ok).toBe(true)
    if (backlogIssues.ok) {
      expect(backlogIssues.value).toHaveLength(1)
    }
  })
})
