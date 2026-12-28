import { describe, expect, it, vi } from "vitest"
import { createApiError, SYMFONY_VIOLATION_CODES } from "@/shared/api"
import { HttpOrganizationGateway } from "./http-organization-gateway"

function createMockDependencies() {
  const apiClient = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  }
  const apiFetch = vi.fn()

  return {
    apiClient,
    apiFetch,
    gateway: new HttpOrganizationGateway({
      apiClient: apiClient as never,
      apiFetch: apiFetch as never,
    }),
  }
}

describe("HttpOrganizationGateway", () => {
  describe("listOrganizations", () => {
    it("fetches paginated organizations and maps Hydra collection", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockResolvedValue({
        member: [{ "@id": "/core-api/organizations/1", id: 1, name: "Acme" }],
        totalItems: 1,
      })

      const result = await gateway.listOrganizations({
        page: 2,
        itemsPerPage: 12,
      })

      expect(apiClient.get).toHaveBeenCalledWith(
        "/core-api/organizations?page=2&itemsPerPage=12"
      )
      expect(result).toEqual({
        ok: true,
        value: {
          items: [{ id: 1, name: "Acme" }],
          totalItems: 1,
          page: 2,
          itemsPerPage: 12,
        },
      })
    })

    it("returns forbidden error on 403 and unexpected_error on unknown failure", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockRejectedValueOnce(createApiError(403, null, "Denied"))

      const forbiddenResult = await gateway.listOrganizations({
        page: 1,
        itemsPerPage: 12,
      })
      expect(forbiddenResult.ok).toBe(false)
      if (!forbiddenResult.ok) {
        expect(forbiddenResult.error.kind).toBe("forbidden")
      }

      apiClient.get.mockRejectedValueOnce(new Error("Network down"))
      const unexpectedResult = await gateway.listOrganizations({
        page: 1,
        itemsPerPage: 12,
      })
      expect(unexpectedResult.ok).toBe(false)
      if (!unexpectedResult.ok) {
        expect(unexpectedResult.error.kind).toBe("unexpected_error")
      }
    })
  })

  describe("listOrganizationMembers", () => {
    it("fetches all members for an organization with bounded pagination", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockResolvedValue({
        member: [
          {
            id: 10,
            organization: "/core-api/organizations/5",
            member: { id: 3, email: "a@b.com", username: "Alice" },
            role: { value: "ADMIN" },
            isBlocked: false,
            joinedAt: "2026-10-01T00:00:00Z",
          },
        ],
        totalItems: 1,
      })

      const result = await gateway.listOrganizationMembers(5)

      expect(apiClient.get).toHaveBeenCalledWith(
        "/core-api/organization_members?organizationId=5&page=1&itemsPerPage=200"
      )
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value).toHaveLength(1)
        expect(result.value[0]?.role).toBe("ADMIN")
      }
    })
  })

  describe("listOrganizationInvitations & revokeOrganizationInvitation", () => {
    it("fetches active invitations for an organization and revokes by id", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockResolvedValue({
        member: [
          {
            id: 14,
            organizationId: 5,
            code: "K7M4P9Q2R8W3",
            createdAt: "2026-11-28T12:00:00Z",
            expiresAt: null,
            maxUses: null,
            usesCount: 0,
            isRevoked: false,
          },
        ],
      })

      const listResult = await gateway.listOrganizationInvitations(5)
      expect(apiClient.get).toHaveBeenCalledWith(
        "/core-api/organization_invitations?organizationId=5"
      )
      expect(listResult.ok).toBe(true)
      if (listResult.ok) {
        expect(listResult.value).toHaveLength(1)
        expect(listResult.value[0]?.code).toBe("K7M4P9Q2R8W3")
      }

      apiClient.delete.mockResolvedValue(null)
      const revokeResult = await gateway.revokeOrganizationInvitation({
        organizationId: 5,
        invitationId: 14,
      })
      expect(apiClient.delete).toHaveBeenCalledWith(
        "/core-api/organization_invitations/14"
      )
      expect(revokeResult.ok).toBe(true)
    })

    it("returns unexpected_error when wire invitation timestamps violate UTC ISO-8601 contract", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockResolvedValue({
        member: [
          {
            id: 15,
            organizationId: 5,
            code: "K7M4P9Q2R8W3",
            createdAt: "2026-11-28 12:00:00",
            expiresAt: null,
            maxUses: null,
            usesCount: 0,
            isRevoked: false,
          },
        ],
      })

      const result = await gateway.listOrganizationInvitations(5)
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("unexpected_error")
      }
    })
  })

  describe("createOrganization", () => {
    it("posts JSON-LD organization creation payload and returns mapped Organization", async () => {
      const { apiFetch, gateway } = createMockDependencies()
      apiFetch.mockResolvedValue({
        "@id": "/core-api/organizations/21",
        id: 21,
        name: "Platform",
      })

      const result = await gateway.createOrganization({ name: "Platform" })

      expect(apiFetch).toHaveBeenCalledWith("/core-api/organizations", {
        method: "POST",
        headers: {
          "Content-Type": "application/ld+json",
        },
        body: { name: "Platform" },
      })
      expect(result).toEqual({
        ok: true,
        value: { id: 21, name: "Platform" },
      })
    })

    it("maps 422 ApiError into validation_error with violations", async () => {
      const { apiFetch, gateway } = createMockDependencies()
      apiFetch.mockRejectedValue(
        createApiError(422, {
          "hydra:description": "name: This value should not be blank.",
          violations: [
            {
              propertyPath: "name",
              message: "This value should not be blank.",
              code: SYMFONY_VIOLATION_CODES.NOT_BLANK,
            },
          ],
        })
      )

      const result = await gateway.createOrganization({ name: "" })

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("validation_error")
        if (result.error.kind === "validation_error") {
          expect(result.error.violations).toHaveLength(1)
          expect(result.error.violations[0]?.propertyPath).toBe("name")
        }
      }
    })
  })

  describe("archiveOrganization", () => {
    it("patches organization with isArchived: true using merge-patch", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.patch.mockResolvedValue({ id: 9, name: "Old Org" })

      const result = await gateway.archiveOrganization({ organizationId: 9 })

      expect(apiClient.patch).toHaveBeenCalledWith(
        "/core-api/organizations/9",
        {
          isArchived: true,
        }
      )
      expect(result.ok).toBe(true)
    })

    it("maps 403 to forbidden and 404 to not_found", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.patch.mockRejectedValueOnce(createApiError(403, null, "Denied"))

      const forbiddenResult = await gateway.archiveOrganization({
        organizationId: 9,
      })
      expect(forbiddenResult.ok).toBe(false)
      if (!forbiddenResult.ok) {
        expect(forbiddenResult.error.kind).toBe("forbidden")
      }

      apiClient.patch.mockRejectedValueOnce(
        createApiError(404, null, "Not found")
      )
      const notFoundResult = await gateway.archiveOrganization({
        organizationId: 9,
      })
      expect(notFoundResult.ok).toBe(false)
      if (!notFoundResult.ok) {
        expect(notFoundResult.error.kind).toBe("not_found")
      }
    })
  })

  describe("createOrganizationInvitation, previewOrganizationInvitation, and acceptOrganizationInvitation", () => {
    it("creates configurable invitations and previews/accepts by code", async () => {
      const { apiClient, apiFetch, gateway } = createMockDependencies()
      apiFetch.mockResolvedValueOnce({
        id: 22,
        organizationId: 5,
        code: "K7M4P9Q2R8W3",
        createdAt: "2026-11-28T12:00:00Z",
        expiresAt: "2026-11-29T12:00:00Z",
        maxUses: 10,
        usesCount: 0,
        isRevoked: false,
      })

      const created = await gateway.createOrganizationInvitation({
        organizationId: 5,
        expiresInHours: 24,
        maxUses: 10,
      })
      expect(apiFetch).toHaveBeenCalledWith(
        "/core-api/organization_invitations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/ld+json",
          },
          body: {
            organizationId: 5,
            expiresInHours: 24,
            maxUses: 10,
          },
        }
      )
      expect(created.ok).toBe(true)

      apiClient.get.mockResolvedValueOnce({
        code: "K7M4P9Q2R8W3",
        organizationId: 5,
        organizationName: "Acme",
        status: "valid",
        alreadyMember: false,
        isBlocked: false,
        expiresAt: null,
      })
      const preview =
        await gateway.previewOrganizationInvitation("K7M4P9Q2R8W3")
      expect(apiClient.get).toHaveBeenCalledWith(
        "/core-api/organization_invitations/preview/K7M4P9Q2R8W3"
      )
      expect(preview.ok).toBe(true)

      apiFetch.mockResolvedValueOnce({
        organizationId: 5,
        organizationName: "Acme",
        membershipId: 88,
      })
      const accepted = await gateway.acceptOrganizationInvitation({
        code: "K7M4P9Q2R8W3",
      })
      expect(apiFetch).toHaveBeenCalledWith(
        "/core-api/organization_invitations/accept",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/ld+json",
          },
          body: {
            code: "K7M4P9Q2R8W3",
          },
        }
      )
      expect(accepted).toEqual({
        ok: true,
        value: {
          organizationId: 5,
          organizationName: "Acme",
          membershipId: 88,
        },
      })
    })

    it("maps 404, 429, and 422 invitation violation codes to domain errors", async () => {
      const { apiClient, apiFetch, gateway } = createMockDependencies()

      apiClient.get.mockRejectedValueOnce(createApiError(404, null, "Missing"))
      const missingPreview =
        await gateway.previewOrganizationInvitation("MISSING12345")
      expect(missingPreview.ok).toBe(false)
      if (!missingPreview.ok) {
        expect(missingPreview.error.kind).toBe("invitation_not_found")
      }

      apiClient.get.mockRejectedValueOnce(
        createApiError(429, null, "Slow down")
      )
      const rateLimited =
        await gateway.previewOrganizationInvitation("K7M4P9Q2R8W3")
      expect(rateLimited.ok).toBe(false)
      if (!rateLimited.ok) {
        expect(rateLimited.error.kind).toBe("too_many_requests")
      }

      for (const [violationCode, expectedKind] of [
        ["INVITATION_EXPIRED", "invitation_expired"],
        ["INVITATION_REVOKED", "invitation_revoked"],
        ["INVITATION_MAX_USES_REACHED", "invitation_max_uses_reached"],
      ] as const) {
        apiClient.get.mockRejectedValueOnce(
          createApiError(422, {
            violations: [
              {
                propertyPath: "code",
                message: "Cannot preview invitation",
                code: violationCode,
              },
            ],
          })
        )
        const failedPreview =
          await gateway.previewOrganizationInvitation("K7M4P9Q2R8W3")
        expect(failedPreview.ok).toBe(false)
        if (!failedPreview.ok) {
          expect(failedPreview.error.kind).toBe(expectedKind)
        }
      }

      for (const [violationCode, expectedKind] of [
        ["INVITATION_EXPIRED", "invitation_expired"],
        ["INVITATION_REVOKED", "invitation_revoked"],
        ["INVITATION_MAX_USES_REACHED", "invitation_max_uses_reached"],
        ["ALREADY_ORGANIZATION_MEMBER", "member_already_exists"],
        ["MEMBER_BLOCKED", "member_blocked"],
      ] as const) {
        apiFetch.mockRejectedValueOnce(
          createApiError(422, {
            violations: [
              {
                propertyPath: "code",
                message: "Cannot redeem invitation",
                code: violationCode,
              },
            ],
          })
        )
        const failed = await gateway.acceptOrganizationInvitation({
          code: "K7M4P9Q2R8W3",
        })
        expect(failed.ok).toBe(false)
        if (!failed.ok) {
          expect(failed.error.kind).toBe(expectedKind)
        }
      }
    })
  })

  describe("getOrganization", () => {
    it("fetches a single organization by id and maps it", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockResolvedValue({
        "@id": "/core-api/organizations/5",
        id: 5,
        name: "Acme Engineering",
      })

      const result = await gateway.getOrganization(5)

      expect(apiClient.get).toHaveBeenCalledWith("/core-api/organizations/5")
      expect(result).toEqual({
        ok: true,
        value: { id: 5, name: "Acme Engineering" },
      })
    })

    it("maps 404 to not_found and 403 to forbidden", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockRejectedValueOnce(
        createApiError(404, null, "Not found")
      )

      const notFound = await gateway.getOrganization(999)
      expect(notFound.ok).toBe(false)
      if (!notFound.ok) {
        expect(notFound.error.kind).toBe("not_found")
      }

      apiClient.get.mockRejectedValueOnce(
        createApiError(403, null, "Forbidden")
      )
      const forbidden = await gateway.getOrganization(5)
      expect(forbidden.ok).toBe(false)
      if (!forbidden.ok) {
        expect(forbidden.error.kind).toBe("forbidden")
      }
    })
  })

  describe("listOrganizationRecentProjects", () => {
    it("fetches recent projects for an organization with descending id ordering", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockResolvedValue({
        member: [{ id: 10, name: "Web", projectMembers: ["/pm/1"] }],
        totalItems: 4,
      })

      const result = await gateway.listOrganizationRecentProjects(5, 6)

      expect(apiClient.get).toHaveBeenCalledWith(
        "/core-api/projects?organizationId=5&page=1&itemsPerPage=6&order%5Bid%5D=desc"
      )
      expect(result).toEqual({
        ok: true,
        value: {
          items: [{ id: 10, name: "Web", memberCount: 1 }],
          totalItems: 4,
        },
      })
    })
  })

  describe("listOrganizationRecentChats", () => {
    it("fetches recent chats for an organization ordered by lastMessageAt", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockResolvedValue({
        member: [{ id: 20, name: "General", type: "general" }],
        totalItems: 2,
      })

      const result = await gateway.listOrganizationRecentChats(5, 5)

      expect(apiClient.get).toHaveBeenCalledWith(
        "/core-api/chats?organizationId=5&page=1&itemsPerPage=5&order%5BlastMessageAt%5D=desc"
      )
      expect(result).toEqual({
        ok: true,
        value: {
          items: [
            {
              id: 20,
              name: "General",
              type: "general",
              lastMessageAt: undefined,
            },
          ],
          totalItems: 2,
        },
      })
    })
  })

  describe("updateOrganization", () => {
    it("patches organization name with merge-patch and returns updated Organization", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.patch.mockResolvedValue({
        "@id": "/core-api/organizations/5",
        id: 5,
        name: "Updated Name",
      })

      const result = await gateway.updateOrganization({
        organizationId: 5,
        name: "Updated Name",
      })

      expect(apiClient.patch).toHaveBeenCalledWith(
        "/core-api/organizations/5",
        { name: "Updated Name" }
      )
      expect(result).toEqual({
        ok: true,
        value: { id: 5, name: "Updated Name" },
      })
    })

    it("maps 422 violations and 403 forbidden errors", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.patch.mockRejectedValueOnce(
        createApiError(422, {
          violations: [
            {
              propertyPath: "name",
              message: "This value should not be blank.",
              code: SYMFONY_VIOLATION_CODES.NOT_BLANK,
            },
          ],
        })
      )

      const validationResult = await gateway.updateOrganization({
        organizationId: 5,
        name: "A",
      })
      expect(validationResult.ok).toBe(false)
      if (!validationResult.ok) {
        expect(validationResult.error.kind).toBe("validation_error")
      }

      apiClient.patch.mockRejectedValueOnce(createApiError(403, null, "Denied"))
      const forbiddenResult = await gateway.updateOrganization({
        organizationId: 5,
        name: "Valid Name",
      })
      expect(forbiddenResult.ok).toBe(false)
      if (!forbiddenResult.ok) {
        expect(forbiddenResult.error.kind).toBe("forbidden")
      }
    })
  })

  describe("updateOrganizationMemberRole", () => {
    it("resolves organization role IRI once, caches it, and patches member with merge-patch", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockResolvedValue({
        member: [
          { "@id": "/core-api/organization_roles/1", value: "CREATOR" },
          { "@id": "/core-api/organization_roles/2", value: "ADMIN" },
          { "@id": "/core-api/organization_roles/3", value: "MEMBER" },
        ],
      })
      apiClient.patch.mockResolvedValue({
        id: 55,
        organization: "/core-api/organizations/5",
        member: { id: 12, email: "bob@example.com", username: "Bob" },
        role: { value: "ADMIN" },
        isBlocked: false,
        joinedAt: "2026-10-05T00:00:00Z",
      })

      const firstResult = await gateway.updateOrganizationMemberRole({
        organizationId: 5,
        memberId: 55,
        role: "ADMIN",
      })
      const secondResult = await gateway.updateOrganizationMemberRole({
        organizationId: 5,
        memberId: 56,
        role: "MEMBER",
      })

      expect(apiClient.get).toHaveBeenCalledTimes(1)
      expect(apiClient.get).toHaveBeenCalledWith(
        "/core-api/organization_roles?page=1&itemsPerPage=200"
      )
      expect(apiClient.patch).toHaveBeenNthCalledWith(
        1,
        "/core-api/organization_members/55",
        { role: "/core-api/organization_roles/2" }
      )
      expect(apiClient.patch).toHaveBeenNthCalledWith(
        2,
        "/core-api/organization_members/56",
        { role: "/core-api/organization_roles/3" }
      )
      expect(firstResult.ok).toBe(true)
      expect(secondResult.ok).toBe(true)
    })

    it("returns not_found when the requested role does not exist in API roles", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockResolvedValue({
        member: [{ "@id": "/core-api/organization_roles/3", value: "MEMBER" }],
      })

      const result = await gateway.updateOrganizationMemberRole({
        organizationId: 5,
        memberId: 55,
        role: "ADMIN",
      })

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("not_found")
      }
      expect(apiClient.patch).not.toHaveBeenCalled()
    })
  })

  describe("removeOrganizationMember", () => {
    it("deletes organization member by id", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.delete.mockResolvedValue(null)

      const result = await gateway.removeOrganizationMember({
        organizationId: 5,
        memberId: 55,
      })

      expect(apiClient.delete).toHaveBeenCalledWith(
        "/core-api/organization_members/55"
      )
      expect(result.ok).toBe(true)
    })

    it("maps 403 to forbidden and 404 to not_found", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.delete.mockRejectedValueOnce(
        createApiError(403, null, "Denied")
      )

      const forbiddenResult = await gateway.removeOrganizationMember({
        organizationId: 5,
        memberId: 55,
      })
      expect(forbiddenResult.ok).toBe(false)
      if (!forbiddenResult.ok) {
        expect(forbiddenResult.error.kind).toBe("forbidden")
      }

      apiClient.delete.mockRejectedValueOnce(
        createApiError(404, null, "Not found")
      )
      const notFoundResult = await gateway.removeOrganizationMember({
        organizationId: 5,
        memberId: 55,
      })
      expect(notFoundResult.ok).toBe(false)
      if (!notFoundResult.ok) {
        expect(notFoundResult.error.kind).toBe("not_found")
      }
    })
  })

  describe("uploadOrganizationImage & removeOrganizationImage", () => {
    it("posts FormData to /core-api/organizations/{id}/image and returns metadata", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.post.mockResolvedValue({
        id: 5,
        imageVersion: "abc123def4567890",
        imageUrl: "/core-api/organizations/5/image?v=abc123def4567890",
      })
      const file = new File([new Uint8Array(64)], "logo.png", {
        type: "image/png",
      })

      const result = await gateway.uploadOrganizationImage({
        organizationId: 5,
        file,
      })

      expect(result).toEqual({
        ok: true,
        value: {
          id: 5,
          imageVersion: "abc123def4567890",
          imageUrl: "/core-api/organizations/5/image?v=abc123def4567890",
        },
      })
      expect(apiClient.post).toHaveBeenCalledWith(
        "/core-api/organizations/5/image",
        expect.any(FormData)
      )
    })

    it("maps image upload HTTP status and error codes to domain errors", async () => {
      const { apiClient, gateway } = createMockDependencies()
      const file = new File([new Uint8Array(32)], "logo.png", {
        type: "image/png",
      })

      apiClient.post.mockRejectedValueOnce(
        createApiError(413, null, "Too large")
      )
      expect(
        await gateway.uploadOrganizationImage({ organizationId: 5, file })
      ).toMatchObject({ ok: false, error: { kind: "image_too_large" } })

      apiClient.post.mockRejectedValueOnce(
        createApiError(415, null, "Unsupported")
      )
      expect(
        await gateway.uploadOrganizationImage({ organizationId: 5, file })
      ).toMatchObject({ ok: false, error: { kind: "invalid_image_type" } })

      apiClient.post.mockRejectedValueOnce(
        createApiError(
          422,
          { error: "IMAGE_INVALID_ASPECT_RATIO", message: "Must be 1:1" },
          "Must be 1:1"
        )
      )
      expect(
        await gateway.uploadOrganizationImage({ organizationId: 5, file })
      ).toMatchObject({
        ok: false,
        error: { kind: "invalid_image_aspect_ratio" },
      })

      apiClient.post.mockRejectedValueOnce(
        createApiError(429, null, "Rate limited")
      )
      expect(
        await gateway.uploadOrganizationImage({ organizationId: 5, file })
      ).toMatchObject({ ok: false, error: { kind: "too_many_requests" } })
    })

    it("deletes organization image and maps 403/429 errors", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.delete.mockResolvedValueOnce(null)

      expect(
        await gateway.removeOrganizationImage({ organizationId: 5 })
      ).toEqual({ ok: true, value: undefined })
      expect(apiClient.delete).toHaveBeenCalledWith(
        "/core-api/organizations/5/image"
      )

      apiClient.delete.mockRejectedValueOnce(
        createApiError(403, null, "Forbidden")
      )
      expect(
        await gateway.removeOrganizationImage({ organizationId: 5 })
      ).toMatchObject({ ok: false, error: { kind: "forbidden" } })

      apiClient.delete.mockRejectedValueOnce(
        createApiError(429, null, "Too many requests")
      )
      expect(
        await gateway.removeOrganizationImage({ organizationId: 5 })
      ).toMatchObject({ ok: false, error: { kind: "too_many_requests" } })
    })
  })
})
