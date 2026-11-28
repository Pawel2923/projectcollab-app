import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"
import { err, ok } from "@/shared/result"
import {
  createForbiddenOrganizationError,
  createOrganizationNotFoundError,
  createOrganizationValidationError,
} from "../../domain/errors/organization-error"
import type { OrganizationGatewayPort } from "../../domain/ports/organization-gateway.port"
import { organizationKeys } from "../organization-keys"
import { ArchiveOrganizationUseCase } from "./archive-organization.use-case"
import { BulkUpdateOrganizationMemberRolesUseCase } from "./bulk-update-organization-member-roles.use-case"
import { CreateOrganizationUseCase } from "./create-organization.use-case"
import { GetOrganizationUseCase } from "./get-organization.use-case"
import { InviteOrganizationMemberUseCase } from "./invite-organization-member.use-case"
import { ListInvitableUsersUseCase } from "./list-invitable-users.use-case"
import { ListOrganizationMembersUseCase } from "./list-organization-members.use-case"
import { ListOrganizationRecentChatsUseCase } from "./list-organization-recent-chats.use-case"
import { ListOrganizationRecentProjectsUseCase } from "./list-organization-recent-projects.use-case"
import { ListOrganizationsUseCase } from "./list-organizations.use-case"
import { RemoveOrganizationMemberUseCase } from "./remove-organization-member.use-case"
import { UpdateOrganizationMemberRoleUseCase } from "./update-organization-member-role.use-case"
import { UpdateOrganizationNameUseCase } from "./update-organization-name.use-case"

function createMockGateway(): OrganizationGatewayPort {
  return {
    getOrganization: vi.fn(),
    listOrganizations: vi.fn(),
    listOrganizationMembers: vi.fn(),
    listOrganizationRecentProjects: vi.fn(),
    listOrganizationRecentChats: vi.fn(),
    listInvitableUsers: vi.fn(),
    createOrganization: vi.fn(),
    updateOrganization: vi.fn(),
    archiveOrganization: vi.fn(),
    inviteOrganizationMember: vi.fn(),
    updateOrganizationMemberRole: vi.fn(),
    removeOrganizationMember: vi.fn(),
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

  describe("ListInvitableUsersUseCase", () => {
    it("delegates to gateway.listInvitableUsers", async () => {
      const gateway = createMockGateway()
      vi.mocked(gateway.listInvitableUsers).mockResolvedValue(
        ok([{ id: 3, email: "u@example.com" }])
      )

      const useCase = new ListInvitableUsersUseCase(gateway)
      const result = await useCase.execute()

      expect(gateway.listInvitableUsers).toHaveBeenCalledTimes(1)
      expect(result.ok).toBe(true)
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

  describe("InviteOrganizationMemberUseCase", () => {
    it("invites member and invalidates organization members cache on success", async () => {
      const gateway = createMockGateway()
      const queryClient = new QueryClient()
      const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
      vi.mocked(gateway.inviteOrganizationMember).mockResolvedValue(
        ok({
          id: 50,
          organizationId: 5,
          member: { id: 12, email: "bob@example.com", username: "Bob" },
          role: "MEMBER",
          isBlocked: false,
          joinedAt: "2026-10-05T00:00:00Z",
        })
      )

      const useCase = new InviteOrganizationMemberUseCase(gateway, queryClient)
      const result = await useCase.execute({
        organizationId: 5,
        userId: 12,
      })

      expect(gateway.inviteOrganizationMember).toHaveBeenCalledWith({
        organizationId: 5,
        userId: 12,
      })
      expect(invalidateSpy).toHaveBeenCalledWith({
        queryKey: organizationKeys.members(5),
      })
      expect(result.ok).toBe(true)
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
          joinedAt: "2026-10-05T00:00:00Z",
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
            joinedAt: "2026-10-05T00:00:00Z",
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
})
