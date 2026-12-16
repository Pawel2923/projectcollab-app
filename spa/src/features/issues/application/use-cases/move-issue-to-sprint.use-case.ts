import { err, ok, type Result } from "@/shared/result"
import {
  createIssueValidationError,
  type IssueError,
} from "../../domain/errors/issue-error"
import type { BoardIssue, ProjectSprint } from "../../domain/models/issue"
import type { IssueSprintAssignmentGatewayPort } from "../../domain/ports/issue-gateway.port"
import { collectIssueSubtree } from "../../domain/services/issue-list-tree"
import { canAssignIssuesToSprint } from "../../domain/services/sprints"
import { issueGateway as defaultIssueGateway } from "../../infrastructure/adapters/http-issue-gateway"

export interface MoveIssueToSprintCommand {
  readonly projectId: number
  readonly issue: BoardIssue
  readonly targetSprint: ProjectSprint | null
  readonly sourceSprintId: number | null
}

export class MoveIssueToSprintUseCase {
  private readonly gateway: IssueSprintAssignmentGatewayPort

  constructor(gateway: IssueSprintAssignmentGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public async execute(
    command: MoveIssueToSprintCommand
  ): Promise<Result<void, IssueError>> {
    const { projectId, issue, targetSprint, sourceSprintId } = command
    if (targetSprint && !canAssignIssuesToSprint(targetSprint)) {
      return err(
        createIssueValidationError(
          [
            {
              propertyPath: "targetSprint",
              message: "Only created and active sprints accept issues.",
            },
          ],
          "Only created and active sprints accept issues."
        )
      )
    }

    if (
      sourceSprintId !== null &&
      !issue.sprintAssignments.some(
        (assignment) =>
          assignment.sprintId === sourceSprintId && !assignment.isArchived
      )
    ) {
      return err(
        createIssueValidationError(
          [
            {
              propertyPath: "sourceSprintId",
              message: "The issue is not assigned to its source sprint.",
            },
          ],
          "Unable to find the issue's current sprint assignment."
        )
      )
    }

    const projectIssuesResult = await this.gateway.listProjectIssues({
      projectId,
    })
    if (!projectIssuesResult.ok) {
      return err(projectIssuesResult.error)
    }

    for (const affectedIssue of collectIssueSubtree(
      issue,
      projectIssuesResult.value
    )) {
      const activeAssignments = affectedIssue.sprintAssignments.filter(
        (assignment) => !assignment.isArchived
      )
      const alreadyAssignedToTarget = targetSprint
        ? activeAssignments.some(
            (assignment) => assignment.sprintId === targetSprint.id
          )
        : false

      if (targetSprint && !alreadyAssignedToTarget) {
        const createResult = await this.gateway.createIssueSprint({
          issueIri: affectedIssue.iri,
          sprintIri: targetSprint.iri,
        })
        if (!createResult.ok) {
          return err(createResult.error)
        }
      }

      for (const assignment of activeAssignments) {
        if (targetSprint?.id === assignment.sprintId) {
          continue
        }

        const deleteResult = await this.gateway.deleteIssueSprint(assignment.id)
        if (!deleteResult.ok) {
          return err(deleteResult.error)
        }
      }
    }

    return ok()
  }
}

export const moveIssueToSprintUseCase = new MoveIssueToSprintUseCase()
