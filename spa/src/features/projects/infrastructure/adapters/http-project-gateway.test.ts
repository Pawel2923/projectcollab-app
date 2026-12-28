import { describe, expect, it, vi } from "vitest"
import { createApiError } from "@/shared/api"
import { HttpProjectGateway } from "./http-project-gateway"

describe("HttpProjectGateway", () => {
  it("lists paginated organization projects", async () => {
    const get = vi.fn().mockResolvedValue({
      member: [
        {
          "@id": "/core-api/projects/11",
          id: 11,
          name: "Web Platform",
          organization: "/core-api/organizations/1",
          isArchived: false,
          projectMembers: ["/core-api/project_members/1"],
        },
      ],
      totalItems: 1,
    })

    const gateway = new HttpProjectGateway({
      apiClient: { get } as never,
      apiFetch: vi.fn() as never,
    })

    const result = await gateway.listOrganizationProjects({
      organizationId: 1,
      page: 2,
      itemsPerPage: 12,
    })

    expect(get).toHaveBeenCalledWith(
      "/core-api/projects?organizationId=1&page=2&itemsPerPage=12"
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.items).toHaveLength(1)
      expect(result.value.page).toBe(2)
    }
  })

  it("creates a project with application/ld+json and organization IRI", async () => {
    const apiFetch = vi.fn().mockResolvedValue({
      "@id": "/core-api/projects/15",
      id: 15,
      name: "New App",
      organization: "/core-api/organizations/4",
      isArchived: false,
      projectMembers: ["/core-api/project_members/99"],
    })

    const gateway = new HttpProjectGateway({
      apiClient: {} as never,
      apiFetch: apiFetch as never,
    })

    const result = await gateway.createProject({
      organizationId: 4,
      name: "New App",
    })

    expect(apiFetch).toHaveBeenCalledWith("/core-api/projects", {
      method: "POST",
      headers: {
        "Content-Type": "application/ld+json",
      },
      body: {
        name: "New App",
        organization: "/core-api/organizations/4",
      },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.id).toBe(15)
      expect(result.value.organizationId).toBe(4)
    }
  })

  it("includes locale in POST /core-api/projects body when provided", async () => {
    const apiFetch = vi.fn().mockResolvedValue({
      "@id": "/core-api/projects/16",
      id: 16,
      name: "English App",
      organization: "/core-api/organizations/4",
      isArchived: false,
      projectMembers: [],
    })

    const gateway = new HttpProjectGateway({
      apiClient: {} as never,
      apiFetch: apiFetch as never,
    })

    const result = await gateway.createProject({
      organizationId: 4,
      name: "English App",
      locale: "en",
    })

    expect(apiFetch).toHaveBeenCalledWith("/core-api/projects", {
      method: "POST",
      headers: {
        "Content-Type": "application/ld+json",
      },
      body: {
        name: "English App",
        organization: "/core-api/organizations/4",
        locale: "en",
      },
    })
    expect(result.ok).toBe(true)
  })

  it("renames a project with a JSON Merge Patch request", async () => {
    const apiFetch = vi.fn().mockResolvedValue({
      id: 11,
      name: "Renamed",
      organization: "/core-api/organizations/3",
      isArchived: false,
    })
    const gateway = new HttpProjectGateway({
      apiClient: {} as never,
      apiFetch: apiFetch as never,
    })

    const result = await gateway.updateProjectName({
      projectId: 11,
      name: "Renamed",
    })

    expect(apiFetch).toHaveBeenCalledWith("/core-api/projects/11", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/merge-patch+json",
      },
      body: { name: "Renamed" },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.name).toBe("Renamed")
    }
  })

  it("archives a project using JSON Merge Patch", async () => {
    const apiFetch = vi.fn().mockResolvedValue(null)
    const gateway = new HttpProjectGateway({
      apiClient: {} as never,
      apiFetch: apiFetch as never,
    })

    expect(await gateway.archiveProject(11)).toEqual({
      ok: true,
      value: undefined,
    })
    expect(apiFetch).toHaveBeenCalledWith("/core-api/projects/11", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/merge-patch+json",
      },
      body: { isArchived: true },
    })
  })

  it("updates member roles using the API role IRI and JSON Merge Patch", async () => {
    const get = vi.fn().mockResolvedValue({
      member: [{ "@id": "/core-api/project_roles/4", value: "VIEWER" }],
    })
    const apiFetch = vi.fn().mockResolvedValue({
      id: 27,
      project: "/core-api/projects/11",
      member: { id: 8, email: "member@example.com" },
      role: { "@id": "/core-api/project_roles/4", value: "VIEWER" },
      joinedAt: "2026-10-01T10:00:00Z",
    })
    const gateway = new HttpProjectGateway({
      apiClient: { get } as never,
      apiFetch: apiFetch as never,
    })

    const result = await gateway.updateProjectMemberRole({
      memberId: 27,
      role: "VIEWER",
    })

    expect(get).toHaveBeenCalledWith(
      "/core-api/project_roles?page=1&itemsPerPage=200"
    )
    expect(apiFetch).toHaveBeenCalledWith("/core-api/project_members/27", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/merge-patch+json",
      },
      body: { role: "/core-api/project_roles/4" },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.role).toBe("VIEWER")
    }
  })

  it("removes a project member with DELETE", async () => {
    const apiFetch = vi.fn().mockResolvedValue(null)
    const gateway = new HttpProjectGateway({
      apiClient: {} as never,
      apiFetch: apiFetch as never,
    })

    expect(await gateway.removeProjectMember(27)).toEqual({
      ok: true,
      value: undefined,
    })
    expect(apiFetch).toHaveBeenCalledWith("/core-api/project_members/27", {
      method: "DELETE",
    })
  })

  it("fetches project issues, statuses, and sprints with bounded pagination in parallel", async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce({
        member: [
          {
            "@id": "/core-api/issues/1",
            id: 1,
            key: "PRJ-1",
            title: "Init",
            status: "/core-api/issue_statuses/1",
            priority: "high",
            estimated: 60,
            loggedTime: 30,
            startDate: "2026-12-01T00:00:00Z",
            endDate: null,
            issueSprints: [
              {
                "@id": "/core-api/issue_sprints/1",
                sprint: "/core-api/sprints/5",
                isArchived: false,
              },
            ],
          },
        ],
      })
      .mockResolvedValueOnce({
        member: [
          {
            "@id": "/core-api/issue_statuses/1",
            id: 1,
            value: "Do zrobienia",
          },
        ],
      })
      .mockResolvedValueOnce({
        member: [
          {
            "@id": "/core-api/sprints/5",
            id: 5,
            name: "Sprint 1",
            isArchived: false,
          },
        ],
      })

    const gateway = new HttpProjectGateway({
      apiClient: { get } as never,
      apiFetch: vi.fn() as never,
    })

    const result = await gateway.getProjectOverviewSnapshot(11)

    expect(get).toHaveBeenNthCalledWith(
      1,
      "/core-api/issues?projectId=11&page=1&itemsPerPage=200"
    )
    expect(get).toHaveBeenNthCalledWith(
      2,
      "/core-api/issue_statuses?project=11&page=1&itemsPerPage=200"
    )
    expect(get).toHaveBeenNthCalledWith(
      3,
      "/core-api/sprints?project=11&page=1&itemsPerPage=200"
    )
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.issues).toHaveLength(1)
      expect(result.value.statuses).toHaveLength(1)
      expect(result.value.sprints).toHaveLength(1)
    }
  })

  it("maps 403, 404, and 422 ApiErrors to domain ProjectError variants", async () => {
    const get = vi
      .fn()
      .mockRejectedValueOnce(createApiError(404, {}, "Not found"))
      .mockRejectedValueOnce(createApiError(403, {}, "Forbidden"))

    const apiFetch = vi.fn().mockRejectedValueOnce(
      createApiError(
        422,
        {
          violations: [{ propertyPath: "name", message: "Too short" }],
        },
        "Validation failed"
      )
    )

    const gateway = new HttpProjectGateway({
      apiClient: { get } as never,
      apiFetch: apiFetch as never,
    })

    const notFound = await gateway.getProject(999)
    expect(notFound.ok).toBe(false)
    if (!notFound.ok) {
      expect(notFound.error.kind).toBe("not_found")
    }

    const forbidden = await gateway.getProject(998)
    expect(forbidden.ok).toBe(false)
    if (!forbidden.ok) {
      expect(forbidden.error.kind).toBe("forbidden")
    }

    const validation = await gateway.createProject({
      organizationId: 1,
      name: "",
    })
    expect(validation.ok).toBe(false)
    if (!validation.ok) {
      expect(validation.error.kind).toBe("validation_error")
    }
  })

  it("invites a project member by resolving role IRI and posting JSON-LD to /core-api/project_members", async () => {
    const get = vi.fn().mockResolvedValueOnce({
      member: [
        { "@id": "/core-api/project_roles/4", id: 4, value: "DEVELOPER" },
        { "@id": "/core-api/project_roles/5", id: 5, value: "VIEWER" },
      ],
    })
    const apiFetch = vi.fn().mockResolvedValueOnce({
      "@id": "/core-api/project_members/77",
      id: 77,
      project: "/core-api/projects/11",
      member: {
        "@id": "/core-api/users/8",
        id: 8,
        email: "dev@example.com",
        username: "devuser",
      },
      role: { "@id": "/core-api/project_roles/4", id: 4, value: "DEVELOPER" },
      isBlocked: false,
      joinedAt: "2026-10-05T12:00:00Z",
    })

    const gateway = new HttpProjectGateway({
      apiClient: { get } as never,
      apiFetch: apiFetch as never,
    })

    const result = await gateway.inviteProjectMember({
      projectId: 11,
      userId: 8,
      role: "DEVELOPER",
    })

    expect(get).toHaveBeenCalledWith(
      "/core-api/project_roles?page=1&itemsPerPage=200"
    )
    expect(apiFetch).toHaveBeenCalledWith("/core-api/project_members", {
      method: "POST",
      headers: {
        "Content-Type": "application/ld+json",
      },
      body: {
        project: "/core-api/projects/11",
        member: "/core-api/users/8",
        role: "/core-api/project_roles/4",
      },
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value).toEqual({
        id: 77,
        projectId: 11,
        member: {
          id: 8,
          email: "dev@example.com",
          username: "devuser",
        },
        role: "DEVELOPER",
        isBlocked: false,
        joinedAt: "2026-10-05T12:00:00Z",
      })
    }
  })

  it("maps already-member 400, 403, 422, and 429 invite errors to InviteProjectMemberError variants", async () => {
    const get = vi.fn().mockResolvedValue({
      member: [
        { "@id": "/core-api/project_roles/4", id: 4, value: "DEVELOPER" },
      ],
    })
    const apiFetch = vi
      .fn()
      .mockRejectedValueOnce(
        createApiError(400, {}, "User is already a member of this project")
      )
      .mockRejectedValueOnce(createApiError(403, {}, "Forbidden"))
      .mockRejectedValueOnce(
        createApiError(
          422,
          { violations: [{ propertyPath: "member", message: "Invalid" }] },
          "Validation failed"
        )
      )
      .mockRejectedValueOnce(createApiError(429, {}, "Too many requests"))

    const gateway = new HttpProjectGateway({
      apiClient: { get } as never,
      apiFetch: apiFetch as never,
    })

    const alreadyMember = await gateway.inviteProjectMember({
      projectId: 11,
      userId: 8,
      role: "DEVELOPER",
    })
    expect(alreadyMember.ok).toBe(false)
    if (!alreadyMember.ok) {
      expect(alreadyMember.error.kind).toBe("member_already_in_project")
    }

    const forbidden = await gateway.inviteProjectMember({
      projectId: 11,
      userId: 8,
      role: "DEVELOPER",
    })
    expect(forbidden.ok).toBe(false)
    if (!forbidden.ok) {
      expect(forbidden.error.kind).toBe("forbidden")
    }

    const validation = await gateway.inviteProjectMember({
      projectId: 11,
      userId: 8,
      role: "DEVELOPER",
    })
    expect(validation.ok).toBe(false)
    if (!validation.ok) {
      expect(validation.error.kind).toBe("validation_error")
    }

    const rateLimited = await gateway.inviteProjectMember({
      projectId: 11,
      userId: 8,
      role: "DEVELOPER",
    })
    expect(rateLimited.ok).toBe(false)
    if (!rateLimited.ok) {
      expect(rateLimited.error.kind).toBe("too_many_requests")
    }
  })

  it("uploads a project image using FormData and returns metadata", async () => {
    const post = vi.fn().mockResolvedValue({
      id: 11,
      imageVersion: "0123456789abcdef",
      imageUrl: "/core-api/projects/11/image?v=0123456789abcdef",
    })
    const gateway = new HttpProjectGateway({
      apiClient: { post } as never,
      apiFetch: vi.fn() as never,
    })

    const blob = new Blob(["webp-bytes"], { type: "image/webp" })
    const result = await gateway.uploadProjectImage({
      projectId: 11,
      organizationId: 5,
      file: blob,
      fileName: "project-image.webp",
    })

    expect(post).toHaveBeenCalledTimes(1)
    const [url, body] = post.mock.calls[0] as [string, FormData]
    expect(url).toBe("/core-api/projects/11/image")
    expect(body).toBeInstanceOf(FormData)
    expect(body.get("file")).toBeTruthy()
    expect(result).toEqual({
      ok: true,
      value: {
        id: 11,
        imageVersion: "0123456789abcdef",
        imageUrl: "/core-api/projects/11/image?v=0123456789abcdef",
      },
    })
  })

  it("maps project image upload error statuses and body codes", async () => {
    const post = vi
      .fn()
      .mockRejectedValueOnce(createApiError(413, {}, "Too large"))
      .mockRejectedValueOnce(createApiError(415, {}, "Unsupported"))
      .mockRejectedValueOnce(createApiError(429, {}, "Rate limited"))
      .mockRejectedValueOnce(
        createApiError(
          422,
          { error: "IMAGE_INVALID_ASPECT_RATIO" },
          "Must be 1:1"
        )
      )
      .mockRejectedValueOnce(
        createApiError(422, { error: "IMAGE_DIMENSIONS_TOO_LARGE" }, "Too wide")
      )
      .mockRejectedValueOnce(
        createApiError(
          422,
          { error: "IMAGE_ANIMATED_NOT_SUPPORTED" },
          "Animated"
        )
      )

    const gateway = new HttpProjectGateway({
      apiClient: { post } as never,
      apiFetch: vi.fn() as never,
    })

    const file = new Blob(["x"], { type: "image/webp" })
    const expectedKinds = [
      "image_too_large",
      "invalid_image_type",
      "too_many_requests",
      "invalid_image_aspect_ratio",
      "invalid_image_dimensions",
      "animated_image_not_supported",
    ] as const

    for (const kind of expectedKinds) {
      const result = await gateway.uploadProjectImage({
        projectId: 11,
        organizationId: 5,
        file,
      })
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe(kind)
      }
    }
  })

  it("removes a project image with DELETE and maps 403/404/429 errors", async () => {
    const del = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(createApiError(403, {}, "Forbidden"))
      .mockRejectedValueOnce(createApiError(404, {}, "Not found"))
      .mockRejectedValueOnce(createApiError(429, {}, "Too many"))

    const gateway = new HttpProjectGateway({
      apiClient: { delete: del } as never,
      apiFetch: vi.fn() as never,
    })

    expect(
      await gateway.removeProjectImage({ projectId: 11, organizationId: 5 })
    ).toEqual({ ok: true, value: undefined })
    expect(del).toHaveBeenCalledWith("/core-api/projects/11/image")

    for (const kind of ["forbidden", "not_found", "too_many_requests"]) {
      const result = await gateway.removeProjectImage({
        projectId: 11,
        organizationId: 5,
      })
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe(kind)
      }
    }
  })
})
