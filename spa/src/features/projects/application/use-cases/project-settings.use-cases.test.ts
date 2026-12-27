import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"
import { organizationKeys } from "@/features/organizations"
import type { UtcIsoString } from "@/shared/datetime"
import { err, ok } from "@/shared/result"
import {
  createProjectValidationError,
  type ProjectError,
} from "../../domain/errors/project-error"
import type { ProjectGatewayPort } from "../../domain/ports/project-gateway.port"
import type { Project, ProjectMember } from "../../domain/models/project"
import { projectKeys } from "../project-keys"
import { ArchiveProjectUseCase } from "./archive-project.use-case"
import { RemoveProjectImageUseCase } from "./remove-project-image.use-case"
import { RemoveProjectMemberUseCase } from "./remove-project-member.use-case"
import { UpdateProjectNameUseCase } from "./update-project-name.use-case"
import { UpdateProjectMemberRoleUseCase } from "./update-project-member-role.use-case"
import { UploadProjectImageUseCase } from "./upload-project-image.use-case"

const project: Project = {
  id: 11,
  organizationId: 3,
  name: "Web Platform",
  isArchived: false,
  memberCount: 2,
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

describe("project settings use cases", () => {
  it("trims and updates a project name, then invalidates project and organization caches", async () => {
    const gateway = createGateway()
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
    vi.mocked(gateway.updateProjectName).mockResolvedValue(ok(project))

    const result = await new UpdateProjectNameUseCase(
      gateway,
      queryClient
    ).execute({
      projectId: 11,
      organizationId: 3,
      name: "  Web Platform  ",
    })

    expect(result).toEqual(ok(project))
    expect(gateway.updateProjectName).toHaveBeenCalledWith({
      projectId: 11,
      name: "Web Platform",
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

  it("rejects names outside the legacy 2-to-50 character constraint without calling the gateway", async () => {
    const gateway = createGateway()
    const useCase = new UpdateProjectNameUseCase(gateway)
    const tooShort = await useCase.execute({
      projectId: 11,
      organizationId: 3,
      name: "x",
    })
    const tooLong = await useCase.execute({
      projectId: 11,
      organizationId: 3,
      name: "x".repeat(51),
    })

    for (const result of [tooShort, tooLong]) {
      expect(result.ok).toBe(false)
      if (!result.ok) {
        expect(result.error.kind).toBe("validation_error")
      }
    }
    expect(gateway.updateProjectName).not.toHaveBeenCalled()
  })

  it("archives a project and invalidates project lists only after success", async () => {
    const gateway = createGateway()
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
    vi.mocked(gateway.archiveProject).mockResolvedValue(ok(undefined))

    const result = await new ArchiveProjectUseCase(
      gateway,
      queryClient
    ).execute({ projectId: 11, organizationId: 3 })

    expect(result).toEqual(ok(undefined))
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

  it("invalidates the project member list after a successful role change or removal", async () => {
    const gateway = createGateway()
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
    const member: ProjectMember = {
      id: 2,
      projectId: 11,
      member: { id: 8, email: "member@example.com" },
      role: "DEVELOPER",
      isBlocked: false,
      joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
    }
    vi.mocked(gateway.updateProjectMemberRole).mockResolvedValue(ok(member))
    vi.mocked(gateway.removeProjectMember).mockResolvedValue(ok(undefined))

    expect(
      await new UpdateProjectMemberRoleUseCase(gateway, queryClient).execute({
        memberId: 2,
        projectId: 11,
        role: "VIEWER",
      })
    ).toEqual(ok(member))
    expect(
      await new RemoveProjectMemberUseCase(gateway, queryClient).execute({
        memberId: 2,
        projectId: 11,
        organizationId: 3,
      })
    ).toEqual(ok(undefined))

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

  it("keeps caches unchanged when a project settings mutation fails", async () => {
    const gateway = createGateway()
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
    const failure: ProjectError = createProjectValidationError([], "Rejected")
    vi.mocked(gateway.updateProjectName).mockResolvedValue(err(failure))

    const result = await new UpdateProjectNameUseCase(
      gateway,
      queryClient
    ).execute({
      projectId: 11,
      organizationId: 3,
      name: "Changed name",
    })

    expect(result).toEqual(err(failure))
    expect(invalidateSpy).not.toHaveBeenCalled()
  })

  it("uploads and removes project images and invalidates project and org recent-projects caches on success", async () => {
    const gateway = createGateway()
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
    const metadata = {
      id: 11,
      imageVersion: "0123456789abcdef",
      imageUrl: "/core-api/projects/11/image?v=0123456789abcdef",
    }
    vi.mocked(gateway.uploadProjectImage).mockResolvedValue(ok(metadata))
    vi.mocked(gateway.removeProjectImage).mockResolvedValue(ok(undefined))

    const uploadResult = await new UploadProjectImageUseCase(
      gateway,
      queryClient
    ).execute({
      projectId: 11,
      organizationId: 3,
      file: new Blob(["webp"], { type: "image/webp" }),
      fileName: "project-image.webp",
    })
    expect(uploadResult).toEqual(ok(metadata))

    const removeResult = await new RemoveProjectImageUseCase(
      gateway,
      queryClient
    ).execute({
      projectId: 11,
      organizationId: 3,
    })
    expect(removeResult).toEqual(ok(undefined))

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
})
