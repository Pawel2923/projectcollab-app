import type { Result } from "@/shared/result"
import type { IssueError } from "../../domain/errors/issue-error"
import type { ProjectSprint } from "../../domain/models/issue"
import type {
  CreateProjectSprintCommand,
  IssueGatewayPort,
} from "../../domain/ports/issue-gateway.port"
import { issueGateway as defaultIssueGateway } from "../../infrastructure/adapters/http-issue-gateway"

export interface SetActiveProjectSprintCommand {
  readonly targetSprintId: number
  readonly existingSprints: readonly ProjectSprint[]
}

export class ListProjectSprintsUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    projectId: number
  ): Promise<Result<readonly ProjectSprint[], IssueError>> {
    return this.gateway.listProjectSprints(projectId)
  }
}

export class CreateProjectSprintUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    command: CreateProjectSprintCommand
  ): Promise<Result<ProjectSprint, IssueError>> {
    const trimmedGoal = command.goal?.trim()
    return this.gateway.createProjectSprint({
      projectId: command.projectId,
      name: command.name.trim(),
      goal: trimmedGoal ? trimmedGoal : undefined,
      startDate: command.startDate,
      endDate: command.endDate,
    })
  }
}

export class SetActiveProjectSprintUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public async execute(
    command: SetActiveProjectSprintCommand
  ): Promise<Result<ProjectSprint, IssueError>> {
    const activeOtherSprints = command.existingSprints.filter(
      (sprint) =>
        sprint.status === "started" &&
        !sprint.isArchived &&
        sprint.id !== command.targetSprintId
    )

    for (const sprint of activeOtherSprints) {
      const stopResult = await this.gateway.updateSprintStatus({
        sprintId: sprint.id,
        status: "completed",
      })
      if (!stopResult.ok) {
        return stopResult
      }
    }

    return this.gateway.updateSprintStatus({
      sprintId: command.targetSprintId,
      status: "started",
    })
  }
}

export const listProjectSprintsUseCase = new ListProjectSprintsUseCase()
export const createProjectSprintUseCase = new CreateProjectSprintUseCase()
export const setActiveProjectSprintUseCase = new SetActiveProjectSprintUseCase()
