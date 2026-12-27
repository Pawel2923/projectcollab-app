import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it, vi } from "vitest"
import { chatKeys } from "@/features/chats"
import { organizationKeys } from "@/features/organizations"
import { err, ok } from "@/shared/result"
import { createForbiddenProjectError } from "../../domain/errors/project-error"
import type { ProjectGatewayPort } from "../../domain/ports/project-gateway.port"
import { projectKeys } from "../project-keys"
import { CreateProjectUseCase } from "./create-project.use-case"
import { GetProjectOverviewUseCase } from "./get-project-overview.use-case"
import { GetProjectUseCase } from "./get-project.use-case"
import { ListOrganizationProjectsUseCase } from "./list-organization-projects.use-case"
import { ListProjectMembersUseCase } from "./list-project-members.use-case"

function createMockGateway(): ProjectGatewayPort {
  return {
    getProject: vi.fn(),
    listOrganizationProjects: vi.fn(),
    listProjectMembers: vi.fn(),
    createProject: vi.fn(),
    updateProjectName: vi.fn(),
    archiveProject: vi.fn(),
    updateProjectMemberRole: vi.fn(),
    inviteProjectMember: vi.fn(),
    removeProjectMember: vi.fn(),
    uploadProjectImage: vi.fn(),
    removeProjectImage: vi.fn(),
    getProjectOverviewSnapshot: vi.fn(),
  }
}

describe("projects use cases", () => {
  it("lists organization projects via gateway", async () => {
    const gateway = createMockGateway()
    const payload = {
      items: [
        {
          id: 11,
          organizationId: 1,
          name: "Web Platform",
          isArchived: false,
          memberCount: 2,
        },
      ],
      totalItems: 1,
      page: 1,
      itemsPerPage: 12,
    }
    vi.mocked(gateway.listOrganizationProjects).mockResolvedValue(ok(payload))

    const useCase = new ListOrganizationProjectsUseCase(gateway)
    const result = await useCase.execute({
      organizationId: 1,
      page: 1,
      itemsPerPage: 12,
    })

    expect(result).toEqual(ok(payload))
    expect(gateway.listOrganizationProjects).toHaveBeenCalledWith({
      organizationId: 1,
      page: 1,
      itemsPerPage: 12,
    })
  })

  it("gets a single project, its members, and its overview snapshot", async () => {
    const gateway = createMockGateway()
    const project = {
      id: 11,
      organizationId: 1,
      name: "Web Platform",
      isArchived: false,
      memberCount: 2,
    }
    vi.mocked(gateway.getProject).mockResolvedValue(ok(project))
    vi.mocked(gateway.listProjectMembers).mockResolvedValue(ok([]))
    vi.mocked(gateway.getProjectOverviewSnapshot).mockResolvedValue(
      ok({ issues: [], statuses: [], sprints: [] })
    )

    expect(await new GetProjectUseCase(gateway).execute(11)).toEqual(
      ok(project)
    )
    expect(await new ListProjectMembersUseCase(gateway).execute(11)).toEqual(
      ok([])
    )
    expect(await new GetProjectOverviewUseCase(gateway).execute(11)).toEqual(
      ok({ issues: [], statuses: [], sprints: [] })
    )
  })

  it("creates a project with trimmed name and invalidates project, organization recent projects, and chat caches on success", async () => {
    const gateway = createMockGateway()
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
    const created = {
      id: 15,
      organizationId: 3,
      name: "New CRM",
      isArchived: false,
      memberCount: 1,
    }
    vi.mocked(gateway.createProject).mockResolvedValue(ok(created))

    const useCase = new CreateProjectUseCase(gateway, queryClient)
    const result = await useCase.execute({
      organizationId: 3,
      name: "  New CRM  ",
      locale: "en",
    })

    expect(result).toEqual(ok(created))
    expect(gateway.createProject).toHaveBeenCalledWith({
      organizationId: 3,
      name: "New CRM",
      locale: "en",
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: projectKeys.lists(),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: organizationKeys.recentProjects(3),
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: chatKeys.all,
    })
  })

  it("does not invalidate caches when creating a project fails", async () => {
    const gateway = createMockGateway()
    const queryClient = new QueryClient()
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries")
    const failure = createForbiddenProjectError("Denied")
    vi.mocked(gateway.createProject).mockResolvedValue(err(failure))

    const useCase = new CreateProjectUseCase(gateway, queryClient)
    const result = await useCase.execute({
      organizationId: 3,
      name: "Restricted",
    })

    expect(result).toEqual(err(failure))
    expect(invalidateSpy).not.toHaveBeenCalled()
  })
})
