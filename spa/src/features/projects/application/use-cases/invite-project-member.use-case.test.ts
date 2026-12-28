import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"
import { organizationKeys } from "@/features/organizations"
import type { UtcIsoString } from "@/shared/datetime"
import { err, ok } from "@/shared/result"
import { createProjectMemberAlreadyExistsError } from "../../domain/errors/project-error"
import type { ProjectMember } from "../../domain/models/project"
import type { ProjectGatewayPort } from "../../domain/ports/project-gateway.port"
import { projectKeys } from "../project-keys"
import { InviteProjectMemberUseCase } from "./invite-project-member.use-case"

const invitedMember: ProjectMember = {
  id: 55,
  projectId: 11,
  member: {
    id: 8,
    email: "dev@example.com",
    username: "devuser",
  },
  role: "DEVELOPER",
  isBlocked: false,
  joinedAt: "2026-10-05T12:00:00Z" as UtcIsoString,
}

function createGateway(): ProjectGatewayPort {
  return {
    getProject: vi.fn(),
    listOrganizationProjects: vi.fn(),
    listProjectMembers: vi.fn(),
    createProject: vi.fn(),
    getProjectOverviewSnapshot: vi.fn(),
    updateProjectName: vi.fn(),
    archiveProject: vi.fn(),
    updateProjectMemberRole: vi.fn(),
    inviteProjectMember: vi.fn(),
    removeProjectMember: vi.fn(),
    uploadProjectImage: vi.fn(),
    removeProjectImage: vi.fn(),
  }
}

describe("InviteProjectMemberUseCase", () => {
  it("invites a member and invalidates project and organization caches on success", async () => {
    const gateway = createGateway()
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
    vi.mocked(gateway.inviteProjectMember).mockResolvedValue(ok(invitedMember))

    const result = await new InviteProjectMemberUseCase(
      gateway,
      queryClient
    ).execute({
      organizationId: 3,
      projectId: 11,
      userId: 8,
      role: "DEVELOPER",
    })

    expect(result).toEqual(ok(invitedMember))
    expect(gateway.inviteProjectMember).toHaveBeenCalledWith({
      projectId: 11,
      userId: 8,
      role: "DEVELOPER",
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: projectKeys.members(11),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: projectKeys.detail(11),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: projectKeys.lists(),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: organizationKeys.recentProjects(3),
    })
  })

  it("rejects invalid projectId, userId, or non-assignable role without calling gateway", async () => {
    const gateway = createGateway()
    const useCase = new InviteProjectMemberUseCase(gateway)

    const invalidProject = await useCase.execute({
      organizationId: 3,
      projectId: 0,
      userId: 8,
      role: "DEVELOPER",
    })
    const invalidUser = await useCase.execute({
      organizationId: 3,
      projectId: 11,
      userId: -1,
      role: "DEVELOPER",
    })
    const invalidRole = await useCase.execute({
      organizationId: 3,
      projectId: 11,
      userId: 8,
      role: "CREATOR" as never,
    })

    for (const result of [invalidProject, invalidUser, invalidRole]) {
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("validation_error")
      }
    }
    expect(gateway.inviteProjectMember).not.toHaveBeenCalled()
  })

  it("propagates gateway errors without invalidating caches", async () => {
    const gateway = createGateway()
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
    const alreadyMemberError = createProjectMemberAlreadyExistsError()
    vi.mocked(gateway.inviteProjectMember).mockResolvedValue(
      err(alreadyMemberError)
    )

    const result = await new InviteProjectMemberUseCase(
      gateway,
      queryClient
    ).execute({
      organizationId: 3,
      projectId: 11,
      userId: 8,
      role: "DEVELOPER",
    })

    expect(result).toEqual(err(alreadyMemberError))
    expect(invalidateSpy).not.toHaveBeenCalled()
  })
})
