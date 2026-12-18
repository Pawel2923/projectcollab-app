import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import { err, ok } from "@/shared/result"
import {
  createForbiddenOrganizationError,
  createOrganizationNotFoundError,
  createOrganizationValidationError,
} from "../../domain/errors/organization-error"
import type { OrganizationGatewayPort } from "../../domain/ports/organization-gateway.port"
import { organizationKeys } from "../organization-keys"
import { ArchiveOrganizationUseCase } from "./archive-organization.use-case"
import { AcceptOrganizationInvitationUseCase } from "./accept-organization-invitation.use-case"
import { BulkUpdateOrganizationMemberRolesUseCase } from "./bulk-update-organization-member-roles.use-case"
import { CreateOrganizationInvitationUseCase } from "./create-organization-invitation.use-case"
import { CreateOrganizationUseCase } from "./create-organization.use-case"
import { GetOrganizationUseCase } from "./get-organization.use-case"
import { ListOrganizationInvitationsUseCase } from "./list-organization-invitations.use-case"
import { ListOrganizationMembersUseCase } from "./list-organization-members.use-case"
import { ListOrganizationRecentChatsUseCase } from "./list-organization-recent-chats.use-case"
import { ListOrganizationRecentProjectsUseCase } from "./list-organization-recent-projects.use-case"
import { ListOrganizationsUseCase } from "./list-organizations.use-case"
import { PreviewOrganizationInvitationUseCase } from "./preview-organization-invitation.use-case"
import { RemoveOrganizationImageUseCase } from "./remove-organization-image.use-case"
import { RemoveOrganizationMemberUseCase } from "./remove-organization-member.use-case"
import { RevokeOrganizationInvitationUseCase } from "./revoke-organization-invitation.use-case"
import { UpdateOrganizationMemberRoleUseCase } from "./update-organization-member-role.use-case"
import { UpdateOrganizationNameUseCase } from "./update-organization-name.use-case"
import { UploadOrganizationImageUseCase } from "./upload-organization-image.use-case"

function createMockGateway(): OrganizationGatewayPort {
  return {
    getOrganization: vi.fn(),
    listOrganizations: vi.fn(),
    listOrganizationMembers: vi.fn(),
    listOrganizationRecentProjects: vi.fn(),
    listOrganizationRecentChats: vi.fn(),
    listOrganizationInvitations: vi.fn(),
    createOrganization: vi.fn(),
    updateOrganization: vi.fn(),
    archiveOrganization: vi.fn(),
    createOrganizationInvitation: vi.fn(),
    revokeOrganizationInvitation: vi.fn(),
    previewOrganizationInvitation: vi.fn(),
    acceptOrganizationInvitation: vi.fn(),
    updateOrganizationMemberRole: vi.fn(),
    removeOrganizationMember: vi.fn(),
    uploadOrganizationImage: vi.fn(),
    removeOrganizationImage: vi.fn(),
  }
}

describe("Organizations Use Cases", () => {
  describe("ListOrganizationsUseCase", () => {
    it("normalizes invalid page numbers and delegates to gateway", async () => {
      const gateway = createMockGateway()
      vi.mocked(gateway.listOrganizations).mockResolvedValue(
        ok({
          items: [{ id: 1, name: "Acme" }],
          totalItems: 1,
          page: 1,
          itemsPerPage: 12,
        })
      )

      const useCase = new ListOrganizationsUseCase(gateway)
      const result = await useCase.execute({ page: -2, itemsPerPage: 12 })

      expect(gateway.listOrganizations).toHaveBeenCalledWith({
        page: 1,
        itemsPerPage: 12,
      })
      expect(result.ok).toBe(true)
    })
  })

  describe("ListOrganizationMembersUseCase", () => {
    it("delegates organizationId to gateway", async () => {
      const gateway = createMockGateway()
      vi.mocked(gateway.listOrganizationMembers).mockResolvedValue(ok([]))

      const useCase = new ListOrganizationMembersUseCase(gateway)
      const result = await useCase.execute(15)

      expect(gateway.listOrganizationMembers).toHaveBeenCalledWith(15)
      expect(result).toEqual({ ok: true, value: [] })
    })
  })

  describe("ListOrganizationInvitationsUseCase & RevokeOrganizationInvitationUseCase", () => {
    it("lists active invitations and invalidates invitations query on revoke", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")

      vi.mocked(gateway.listOrganizationInvitations).mockResolvedValue(ok([]))
      const listUseCase = new ListOrganizationInvitationsUseCase(gateway)
      expect((await listUseCase.execute(5)).ok).toBe(true)
      expect(gateway.listOrganizationInvitations).toHaveBeenCalledWith(5)

      vi.mocked(gateway.revokeOrganizationInvitation).mockResolvedValue(ok())
      const revokeUseCase = new RevokeOrganizationInvitationUseCase(
        gateway,
        queryClient
      )
      const revoked = await revokeUseCase.execute({
        organizationId: 5,
        invitationId: 14,
      })
      expect(revoked.ok).toBe(true)
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.invitations(5),
      })
    })
  })

  describe("CreateOrganizationUseCase", () => {
    it("trims name, delegates to gateway, and invalidates organization lists on success", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      vi.mocked(gateway.createOrganization).mockResolvedValue(
        ok({ id: 7, name: "Design" })
      )

      const useCase = new CreateOrganizationUseCase(gateway, queryClient)
      const result = await useCase.execute({ name: "  Design  " })

      expect(gateway.createOrganization).toHaveBeenCalledWith({
        name: "Design",
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.lists(),
      })
      expect(result).toEqual({ ok: true, value: { id: 7, name: "Design" } })
    })

    it("does not invalidate query cache when creation fails", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      vi.mocked(gateway.createOrganization).mockResolvedValue(
        err(
          createOrganizationValidationError([
            { propertyPath: "name", message: "Required" },
          ])
        )
      )

      const useCase = new CreateOrganizationUseCase(gateway, queryClient)
      const result = await useCase.execute({ name: "" })

      expect(result.ok).toBe(false)
      expect(invalidateSpy).not.toHaveBeenCalled()
    })
  })

  describe("ArchiveOrganizationUseCase", () => {
    it("archives organization, invalidates lists, and removes member cache on success", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      const removeSpy = vi.spyOn(queryClient, "removeQueries")
      vi.mocked(gateway.archiveOrganization).mockResolvedValue(ok())

      const useCase = new ArchiveOrganizationUseCase(gateway, queryClient)
      const result = await useCase.execute({ organizationId: 9 })

      expect(gateway.archiveOrganization).toHaveBeenCalledWith({
        organizationId: 9,
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.lists(),
      })
      expect(removeSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.members(9),
      })
      expect(result.ok).toBe(true)
    })

    it("does not mutate cache when archiving fails", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      vi.mocked(gateway.archiveOrganization).mockResolvedValue(
        err(createForbiddenOrganizationError())
      )

      const useCase = new ArchiveOrganizationUseCase(gateway, queryClient)
      const result = await useCase.execute({ organizationId: 9 })

      expect(result.ok).toBe(false)
      expect(invalidateSpy).not.toHaveBeenCalled()
    })
  })

  describe("CreateOrganizationInvitationUseCase, PreviewOrganizationInvitationUseCase, and AcceptOrganizationInvitationUseCase", () => {
    it("creates invitation and invalidates organization invitations cache", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")

      vi.mocked(gateway.createOrganizationInvitation).mockResolvedValue(
        ok({
          id: 21,
          organizationId: 5,
          code: "K7M4P9Q2R8W3",
          createdAt: "2026-11-28T12:00:00Z" as UtcIsoString,
          expiresAt: null,
          maxUses: 5,
          usesCount: 0,
          isRevoked: false,
        })
      )

      const createUseCase = new CreateOrganizationInvitationUseCase(
        gateway,
        queryClient
      )
      const created = await createUseCase.execute({
        organizationId: 5,
        expiresInHours: null,
        maxUses: 5,
      })
      expect(created.ok).toBe(true)
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.invitations(5),
      })
    })

    it("normalizes code in preview and accept use cases and invalidates organization caches on join", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")

      vi.mocked(gateway.previewOrganizationInvitation).mockResolvedValue(
        ok({
          code: "K7M4P9Q2R8W3",
          organizationId: 5,
          organizationName: "Acme",
          status: "valid",
          alreadyMember: false,
          isBlocked: false,
          expiresAt: null,
        })
      )

      const previewUseCase = new PreviewOrganizationInvitationUseCase(gateway)
      const preview = await previewUseCase.execute("  k7m4-p9q2-r8w3 ")
      expect(preview.ok).toBe(true)
      expect(gateway.previewOrganizationInvitation).toHaveBeenCalledWith(
        "K7M4P9Q2R8W3"
      )

      vi.mocked(gateway.acceptOrganizationInvitation).mockResolvedValue(
        ok({
          organizationId: 5,
          organizationName: "Acme",
          membershipId: 91,
        })
      )

      const acceptUseCase = new AcceptOrganizationInvitationUseCase(
        gateway,
        queryClient
      )
      const accepted = await acceptUseCase.execute({
        code: "https://localhost/spa/organizations/join/k7m4-p9q2-r8w3",
      })
      expect(accepted.ok).toBe(true)
      expect(gateway.acceptOrganizationInvitation).toHaveBeenCalledWith({
        code: "K7M4P9Q2R8W3",
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.lists(),
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.detail(5),
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.members(5),
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.invitationPreview("K7M4P9Q2R8W3"),
      })
    })
  })

  describe("GetOrganizationUseCase", () => {
    it("delegates organizationId to gateway.getOrganization", async () => {
      const gateway = createMockGateway()
      vi.mocked(gateway.getOrganization).mockResolvedValue(
        ok({ id: 4, name: "Acme" })
      )

      const useCase = new GetOrganizationUseCase(gateway)
      const result = await useCase.execute(4)

      expect(gateway.getOrganization).toHaveBeenCalledWith(4)
      expect(result).toEqual({ ok: true, value: { id: 4, name: "Acme" } })
    })
  })

  describe("ListOrganizationRecentProjectsUseCase", () => {
    it("delegates organizationId and limit to gateway", async () => {
      const gateway = createMockGateway()
      vi.mocked(gateway.listOrganizationRecentProjects).mockResolvedValue(
        ok({ items: [{ id: 1, name: "Web", memberCount: 3 }], totalItems: 1 })
      )

      const useCase = new ListOrganizationRecentProjectsUseCase(gateway)
      const result = await useCase.execute(4, 6)

      expect(gateway.listOrganizationRecentProjects).toHaveBeenCalledWith(4, 6)
      expect(result.ok).toBe(true)
    })
  })

  describe("ListOrganizationRecentChatsUseCase", () => {
    it("delegates organizationId and limit to gateway", async () => {
      const gateway = createMockGateway()
      vi.mocked(gateway.listOrganizationRecentChats).mockResolvedValue(
        ok({
          items: [{ id: 2, name: "General", type: "general" }],
          totalItems: 1,
        })
      )

      const useCase = new ListOrganizationRecentChatsUseCase(gateway)
      const result = await useCase.execute(4, 5)

      expect(gateway.listOrganizationRecentChats).toHaveBeenCalledWith(4, 5)
      expect(result.ok).toBe(true)
    })
  })

  describe("UpdateOrganizationNameUseCase", () => {
    it("trims name, updates cache detail, and invalidates lists on success", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const setDataSpy = vi.spyOn(queryClient, "setQueryData")
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      vi.mocked(gateway.updateOrganization).mockResolvedValue(
        ok({ id: 7, name: "Renamed Org" })
      )

      const useCase = new UpdateOrganizationNameUseCase(gateway, queryClient)
      const result = await useCase.execute({
        organizationId: 7,
        name: "  Renamed Org  ",
      })

      expect(gateway.updateOrganization).toHaveBeenCalledWith({
        organizationId: 7,
        name: "Renamed Org",
      })
      expect(setDataSpy).toHaveBeenCalledWith(organizationKeys.detail(7), {
        id: 7,
        name: "Renamed Org",
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.lists(),
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.detail(7),
      })
      expect(result.ok).toBe(true)
    })

    it("does not mutate cache when update fails", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      vi.mocked(gateway.updateOrganization).mockResolvedValue(
        err(createForbiddenOrganizationError())
      )

      const useCase = new UpdateOrganizationNameUseCase(gateway, queryClient)
      const result = await useCase.execute({
        organizationId: 7,
        name: "Renamed Org",
      })

      expect(result.ok).toBe(false)
      expect(invalidateSpy).not.toHaveBeenCalled()
    })
  })

  describe("UpdateOrganizationMemberRoleUseCase", () => {
    it("updates role and invalidates organization members cache on success", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      vi.mocked(gateway.updateOrganizationMemberRole).mockResolvedValue(
        ok({
          id: 55,
          organizationId: 5,
          member: { id: 12, email: "bob@example.com", username: "Bob" },
          role: "ADMIN",
          isBlocked: false,
          joinedAt: "2026-10-05T00:00:00Z" as UtcIsoString,
        })
      )

      const useCase = new UpdateOrganizationMemberRoleUseCase(
        gateway,
        queryClient
      )
      const result = await useCase.execute({
        organizationId: 5,
        memberId: 55,
        role: "ADMIN",
      })

      expect(gateway.updateOrganizationMemberRole).toHaveBeenCalledWith({
        organizationId: 5,
        memberId: 55,
        role: "ADMIN",
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.members(5),
      })
      expect(result.ok).toBe(true)
    })
  })

  describe("BulkUpdateOrganizationMemberRolesUseCase", () => {
    it("updates multiple members, reports partial success/failure counts, and invalidates once", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      vi.mocked(gateway.updateOrganizationMemberRole)
        .mockResolvedValueOnce(
          ok({
            id: 10,
            organizationId: 5,
            member: { id: 1, email: "a@example.com" },
            role: "ADMIN",
            isBlocked: false,
            joinedAt: "2026-10-05T00:00:00Z" as UtcIsoString,
          })
        )
        .mockResolvedValueOnce(err(createOrganizationNotFoundError()))

      const useCase = new BulkUpdateOrganizationMemberRolesUseCase(
        gateway,
        queryClient
      )
      const summary = await useCase.execute({
        organizationId: 5,
        memberIds: [10, 11],
        role: "ADMIN",
      })

      expect(summary).toEqual({ succeededCount: 1, failedCount: 1 })
      expect(invalidateSpy).toHaveBeenCalledTimes(1)
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.members(5),
      })
    })

    it("does not invalidate when all updates fail or memberIds is empty", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      vi.mocked(gateway.updateOrganizationMemberRole).mockResolvedValue(
        err(createForbiddenOrganizationError())
      )

      const useCase = new BulkUpdateOrganizationMemberRolesUseCase(
        gateway,
        queryClient
      )
      const failedSummary = await useCase.execute({
        organizationId: 5,
        memberIds: [10],
        role: "MEMBER",
      })
      expect(failedSummary).toEqual({ succeededCount: 0, failedCount: 1 })

      const emptySummary = await useCase.execute({
        organizationId: 5,
        memberIds: [],
        role: "MEMBER",
      })
      expect(emptySummary).toEqual({ succeededCount: 0, failedCount: 0 })
      expect(invalidateSpy).not.toHaveBeenCalled()
    })
  })

  describe("RemoveOrganizationMemberUseCase", () => {
    it("removes member and invalidates organization members cache on success", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      vi.mocked(gateway.removeOrganizationMember).mockResolvedValue(ok())

      const useCase = new RemoveOrganizationMemberUseCase(gateway, queryClient)
      const result = await useCase.execute({
        organizationId: 5,
        memberId: 55,
      })

      expect(gateway.removeOrganizationMember).toHaveBeenCalledWith({
        organizationId: 5,
        memberId: 55,
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.members(5),
      })
      expect(result.ok).toBe(true)
    })
  })

  describe("UploadOrganizationImageUseCase & RemoveOrganizationImageUseCase", () => {
    it("uploads an image and invalidates organization detail and list queries", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      const file = new File([new Uint8Array(64)], "logo.png", {
        type: "image/png",
      })
      vi.mocked(gateway.uploadOrganizationImage).mockResolvedValue(
        ok({
          id: 9,
          imageVersion: "abc123def4567890",
          imageUrl: "/core-api/organizations/9/image?v=abc123def4567890",
        })
      )

      const useCase = new UploadOrganizationImageUseCase(gateway, queryClient)
      const result = await useCase.execute({ organizationId: 9, file })

      expect(result.ok).toBe(true)
      expect(gateway.uploadOrganizationImage).toHaveBeenCalledWith({
        organizationId: 9,
        file,
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.detail(9),
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.lists(),
      })
    })

    it("removes an image and invalidates organization detail and list queries", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      vi.mocked(gateway.removeOrganizationImage).mockResolvedValue(ok())

      const useCase = new RemoveOrganizationImageUseCase(gateway, queryClient)
      const result = await useCase.execute({ organizationId: 9 })

      expect(result.ok).toBe(true)
      expect(gateway.removeOrganizationImage).toHaveBeenCalledWith({
        organizationId: 9,
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.detail(9),
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.lists(),
      })
    })
  })
})
