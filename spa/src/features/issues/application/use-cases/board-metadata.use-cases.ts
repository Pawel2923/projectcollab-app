import type { Result } from "@/shared/result"
import type { IssueError } from "../../domain/errors/issue-error"
import type {
  IssueResolution,
  IssueStatus,
  IssueType,
} from "../../domain/models/issue"
import type {
  CreateIssueStatusCommand,
  CreateIssueTypeCommand,
  IssueGatewayPort,
  UpdateIssueStatusLabelCommand,
  UpdateIssueTypeLabelCommand,
} from "../../domain/ports/issue-gateway.port"
import { issueGateway as defaultIssueGateway } from "../../infrastructure/adapters/http-issue-gateway"

export class ListIssueStatusesUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    projectId: number
  ): Promise<Result<readonly IssueStatus[], IssueError>> {
    return this.gateway.listIssueStatuses(projectId)
  }
}

export class CreateIssueStatusUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    command: CreateIssueStatusCommand
  ): Promise<Result<IssueStatus, IssueError>> {
    return this.gateway.createIssueStatus({
      projectId: command.projectId,
      value: command.value.trim(),
    })
  }
}

export class UpdateIssueStatusLabelUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    command: UpdateIssueStatusLabelCommand
  ): Promise<Result<IssueStatus, IssueError>> {
    return this.gateway.updateIssueStatusLabel({
      statusId: command.statusId,
      value: command.value.trim(),
    })
  }
}

export class DeleteIssueStatusUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(statusId: number): Promise<Result<void, IssueError>> {
    return this.gateway.deleteIssueStatus(statusId)
  }
}

export class ListIssueTypesUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    projectId: number
  ): Promise<Result<readonly IssueType[], IssueError>> {
    return this.gateway.listIssueTypes(projectId)
  }
}

export class CreateIssueTypeUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    command: CreateIssueTypeCommand
  ): Promise<Result<IssueType, IssueError>> {
    return this.gateway.createIssueType({
      projectId: command.projectId,
      value: command.value.trim(),
    })
  }
}

export class UpdateIssueTypeLabelUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    command: UpdateIssueTypeLabelCommand
  ): Promise<Result<IssueType, IssueError>> {
    return this.gateway.updateIssueTypeLabel({
      typeId: command.typeId,
      value: command.value.trim(),
    })
  }
}

export class DeleteIssueTypeUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(typeId: number): Promise<Result<void, IssueError>> {
    return this.gateway.deleteIssueType(typeId)
  }
}

export class ListIssueResolutionsUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    projectId: number
  ): Promise<Result<readonly IssueResolution[], IssueError>> {
    return this.gateway.listIssueResolutions(projectId)
  }
}

export const listIssueStatusesUseCase = new ListIssueStatusesUseCase()
export const createIssueStatusUseCase = new CreateIssueStatusUseCase()
export const updateIssueStatusLabelUseCase = new UpdateIssueStatusLabelUseCase()
export const deleteIssueStatusUseCase = new DeleteIssueStatusUseCase()
export const listIssueTypesUseCase = new ListIssueTypesUseCase()
export const createIssueTypeUseCase = new CreateIssueTypeUseCase()
export const updateIssueTypeLabelUseCase = new UpdateIssueTypeLabelUseCase()
export const deleteIssueTypeUseCase = new DeleteIssueTypeUseCase()
export const listIssueResolutionsUseCase = new ListIssueResolutionsUseCase()
