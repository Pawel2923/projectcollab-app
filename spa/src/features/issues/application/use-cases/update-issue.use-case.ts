import { err, type Result } from "@/shared/result"
import {
  createIssueValidationError,
  type IssueError,
} from "../../domain/errors/issue-error"
import type { IssueDetail } from "../../domain/models/issue"
import type {
  IssueGatewayPort,
  UpdateIssueCommand,
} from "../../domain/ports/issue-gateway.port"
import { issueGateway as defaultIssueGateway } from "../../infrastructure/adapters/http-issue-gateway"

export class UpdateIssueUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public async execute(
    command: UpdateIssueCommand
  ): Promise<Result<IssueDetail, IssueError>> {
    const normalizedTitle =
      command.title !== undefined ? command.title.trim() : undefined

    if (normalizedTitle !== undefined && normalizedTitle.length === 0) {
      return err(
        createIssueValidationError(
          [{ propertyPath: "title", message: "Title is required." }],
          "Title is required."
        )
      )
    }

    if (
      command.startDate &&
      command.endDate &&
      new Date(command.endDate).getTime() <
        new Date(command.startDate).getTime()
    ) {
      return err(
        createIssueValidationError(
          [
            {
              propertyPath: "endDate",
              message: "End date must be after start date.",
            },
          ],
          "End date must be after start date."
        )
      )
    }

    if (
      (typeof command.estimatedMinutes === "number" &&
        command.estimatedMinutes < 0) ||
      (typeof command.loggedMinutes === "number" && command.loggedMinutes < 0)
    ) {
      return err(
        createIssueValidationError([], "Time values must be non-negative.")
      )
    }

    const selfIri = `/core-api/issues/${command.issueId}`
    if (
      typeof command.parentIssueIri === "string" &&
      command.parentIssueIri.trim() === selfIri
    ) {
      return err(
        createIssueValidationError(
          [
            {
              propertyPath: "parentIssue",
              message: "An issue cannot be its own parent.",
            },
          ],
          "An issue cannot be its own parent."
        )
      )
    }

    if (command.relatedIssueIris?.some((iri) => iri.trim() === selfIri)) {
      return err(
        createIssueValidationError(
          [
            {
              propertyPath: "relatedIssues",
              message: "An issue cannot be related to itself.",
            },
          ],
          "An issue cannot be related to itself."
        )
      )
    }

    return this.gateway.updateIssue({
      ...command,
      ...(normalizedTitle !== undefined ? { title: normalizedTitle } : {}),
    })
  }
}

export const updateIssueUseCase = new UpdateIssueUseCase()
