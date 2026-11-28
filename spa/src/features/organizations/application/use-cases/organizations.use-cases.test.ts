import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"
import { err, ok } from "@/shared/result"
import {
  createForbiddenOrganizationError,
  createOrganizationValidationError,
} from "../../domain/errors/organization-error"
import type { OrganizationGatewayPort } from "../../domain/ports/organization-gateway.port"
import { organizationKeys } from "../organization-keys"
import { ArchiveOrganizationUseCase } from "./archive-organization.use-case"
import { CreateOrganizationUseCase } from "./create-organization.use-case"
import { InviteOrganizationMemberUseCase } from "./invite-organization-member.use-case"
import { ListInvitableUsersUseCase } from "./list-invitable-users.use-case"
import { ListOrganizationMembersUseCase } from "./list-organization-members.use-case"
import { ListOrganizationsUseCase } from "./list-organizations.use-case"

function createMockGateway(): OrganizationGatewayPort {
  return {
    listOrganizations: vi.fn(),
    listOrganizationMembers: vi.fn(),
    listInvitableUsers: vi.fn(),
    createOrganization: vi.fn(),
    archiveOrganization: vi.fn(),
    inviteOrganizationMember: vi.fn(),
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
})
