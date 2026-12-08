import type { QueryClient } from "@tanstack/react-query"
import { organizationKeys } from "@/features/organizations"
import { queryClient as defaultQueryClient } from "@/shared/api"
import { err, type Result } from "@/shared/result"
import {
  createProjectValidationError,
  type InviteProjectMemberError,
} from "../../domain/errors/project-error"
import {
  PROJECT_ASSIGNABLE_ROLES,
  type ProjectMember,
} from "../../domain/models/project"
import type {
  InviteProjectMemberCommand,
  ProjectGatewayPort,
} from "../../domain/ports/project-gateway.port"
import { projectGateway as defaultProjectGateway } from "../../infrastructure/adapters/http-project-gateway"
import { projectKeys } from "../project-keys"

export interface InviteProjectMemberInput extends InviteProjectMemberCommand {
  readonly organizationId: number
}

const ASSIGNABLE_ROLE_SET: ReadonlySet<string> = new Set(
  PROJECT_ASSIGNABLE_ROLES
)

export class InviteProjectMemberUseCase {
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
    input: InviteProjectMemberInput
  ): Promise<Result<ProjectMember, InviteProjectMemberError>> {
    if (!Number.isInteger(input.projectId) || input.projectId <= 0) {
      return err(
        createProjectValidationError(
          [{ propertyPath: "project", message: "Invalid project ID." }],
          "Invalid project ID."
        )
      )
    }

    if (!Number.isInteger(input.userId) || input.userId <= 0) {
      return err(
        createProjectValidationError(
          [{ propertyPath: "member", message: "Select a member to invite." }],
          "Select a member to invite."
        )
      )
    }

    if (!ASSIGNABLE_ROLE_SET.has(input.role)) {
      return err(
        createProjectValidationError(
          [{ propertyPath: "role", message: "Select a valid project role." }],
          "Select a valid project role."
        )
      )
    }

    const result = await this.gateway.inviteProjectMember({
      projectId: input.projectId,
      userId: input.userId,
      role: input.role,
    })

    if (result.ok) {
      await Promise.all([
        this.queryClientInstance.invalidateQueries({
          queryKey: projectKeys.members(input.projectId),
        }),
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

export const inviteProjectMemberUseCase = new InviteProjectMemberUseCase()
