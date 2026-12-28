import type { QueryClient } from "@tanstack/react-query"
import { chatKeys } from "@/features/chats"
import { organizationKeys } from "@/features/organizations"
import { queryClient as defaultQueryClient } from "@/shared/api"
import type { Result } from "@/shared/result"
import type { CreateProjectError } from "../../domain/errors/project-error"
import type { Project } from "../../domain/models/project"
import type {
  CreateProjectCommand,
  ProjectGatewayPort,
} from "../../domain/ports/project-gateway.port"
import { projectGateway as defaultProjectGateway } from "../../infrastructure/adapters/http-project-gateway"
import { projectKeys } from "../project-keys"

export class CreateProjectUseCase {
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
    command: CreateProjectCommand
  ): Promise<Result<Project, CreateProjectError>> {
    const result = await this.gateway.createProject({
      organizationId: command.organizationId,
      name: command.name.trim(),
      ...(command.locale !== undefined ? { locale: command.locale } : {}),
    })

    if (result.ok) {
      await Promise.all([
        this.queryClientInstance.invalidateQueries({
          queryKey: projectKeys.lists(),
        }),
        this.queryClientInstance.invalidateQueries({
          queryKey: organizationKeys.recentProjects(command.organizationId),
        }),
        this.queryClientInstance.invalidateQueries({
          queryKey: chatKeys.all,
        }),
      ])
    }

    return result
  }
}

export const createProjectUseCase = new CreateProjectUseCase()
