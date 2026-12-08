import type { QueryClient } from "@tanstack/react-query"
import { organizationKeys } from "@/features/organizations"
import { queryClient as defaultQueryClient } from "@/shared/api"
import { err, type Result } from "@/shared/result"
import {
  createProjectValidationError,
  type ProjectError,
} from "../../domain/errors/project-error"
import type { Project } from "../../domain/models/project"
import type { ProjectGatewayPort } from "../../domain/ports/project-gateway.port"
import { projectGateway as defaultProjectGateway } from "../../infrastructure/adapters/http-project-gateway"
import { projectKeys } from "../project-keys"
import { updateProjectNameSchema } from "../validation/update-project-name.schema"

export interface UpdateProjectNameInput {
  readonly projectId: number
  readonly organizationId: number
  readonly name: string
}

export class UpdateProjectNameUseCase {
  private readonly gateway: ProjectGatewayPort
  private readonly queryClientInstance: QueryClient

  constructor(
    gateway: ProjectGatewayPort = defaultProjectGateway,
    queryClientInstance: QueryClient = defaultQueryClient
  ) {
    this.gateway = gateway
    this.queryClientInstance = queryClientInstance
  }

  public async execute(
    input: UpdateProjectNameInput
  ): Promise<Result<Project, ProjectError>> {
    const validated = updateProjectNameSchema.safeParse({ name: input.name })
    if (!validated.success) {
      return err(
        createProjectValidationError(
          validated.error.issues.map((issue) => ({
            propertyPath: issue.path.join("."),
            message: issue.message,
          }))
        )
      )
    }

    const result = await this.gateway.updateProjectName({
      projectId: input.projectId,
      name: validated.data.name,
    })

    if (result.ok) {
      this.queryClientInstance.setQueryData(
        projectKeys.detail(input.projectId),
        result.value
      )
      await Promise.all([
        this.queryClientInstance.invalidateQueries({
          queryKey: projectKeys.detail(input.projectId),
        }),
        this.queryClientInstance.invalidateQueries({
          queryKey: projectKeys.lists(),
        }),
        this.queryClientInstance.invalidateQueries({
          queryKey: organizationKeys.recentProjects(input.organizationId),
        }),
      ])
    }

    return result
  }
}

export const updateProjectNameUseCase = new UpdateProjectNameUseCase()
