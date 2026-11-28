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
    it("fetches all members for an organization without pagination", async () => {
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
        "/core-api/organization_members?organizationId=5&pagination=false"
      )
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value).toHaveLength(1)
        expect(result.value[0]?.role).toBe("ADMIN")
      }
    })
  })

  describe("listInvitableUsers", () => {
    it("fetches users without pagination and maps them", async () => {
      const { apiClient, gateway } = createMockDependencies()
      apiClient.get.mockResolvedValue({
        member: [{ id: 8, email: "bob@example.com", username: "Bob" }],
        totalItems: 1,
      })

      const result = await gateway.listInvitableUsers()

      expect(apiClient.get).toHaveBeenCalledWith(
        "/core-api/users?pagination=false"
      )
      expect(result).toEqual({
        ok: true,
        value: [{ id: 8, email: "bob@example.com", username: "Bob" }],
      })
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

  describe("inviteOrganizationMember", () => {
    it("posts JSON-LD organization_members payload with organization and member IRIs", async () => {
      const { apiFetch, gateway } = createMockDependencies()
      apiFetch.mockResolvedValue({
        id: 100,
        organization: "/core-api/organizations/5",
        member: { id: 12, email: "new@example.com", username: "New User" },
        role: { value: "MEMBER" },
        isBlocked: false,
        joinedAt: "2026-10-05T00:00:00Z",
      })

      const result = await gateway.inviteOrganizationMember({
        organizationId: 5,
        userId: 12,
      })

      expect(apiFetch).toHaveBeenCalledWith("/core-api/organization_members", {
        method: "POST",
        headers: {
          "Content-Type": "application/ld+json",
        },
        body: {
          organization: "/core-api/organizations/5",
          member: "/core-api/users/12",
        },
      })
      expect(result.ok).toBe(true)
      if (result.ok) {
        expect(result.value.member.id).toBe(12)
        expect(result.value.role).toBe("MEMBER")
      }
    })

    it("maps duplicate member 422 violation into member_already_exists", async () => {
      const { apiFetch, gateway } = createMockDependencies()
      apiFetch.mockRejectedValue(
        createApiError(422, {
          violations: [
            {
              propertyPath: "member",
              message: "This user is already a member of this organization.",
              code: SYMFONY_VIOLATION_CODES.UNIQUE_ENTITY_NOT_UNIQUE,
            },
          ],
        })
      )

      const result = await gateway.inviteOrganizationMember({
        organizationId: 5,
        userId: 12,
      })

      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("member_already_exists")
      }
    })
  })
})
