import type { Result } from "@/shared/result"
import type { IssueError } from "../../domain/errors/issue-error"
import type { BoardIssue } from "../../domain/models/issue"
import type {
  CreateIssueCommand,
  IssueGatewayPort,
} from "../../domain/ports/issue-gateway.port"
import { issueGateway as defaultIssueGateway } from "../../infrastructure/adapters/http-issue-gateway"

export class CreateIssueUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    command: CreateIssueCommand
  ): Promise<Result<BoardIssue, IssueError>> {
    const trimmedDescription = command.description?.trim()
    const trimmedParentIri = command.parentIssueIri?.trim()
    const normalizedRelatedIris = command.relatedIssueIris
      ? Array.from(
          new Set(
            command.relatedIssueIris
              .map((iri) => iri.trim())
              .filter((iri) => iri.length > 0)
          )
        )
      : []

    const normalizedCommand: CreateIssueCommand = {
      projectId: command.projectId,
      title: command.title.trim(),
      priority: command.priority,
      statusId: command.statusId,
      typeId: command.typeId,
      ...(trimmedDescription ? { description: trimmedDescription } : {}),
      ...(trimmedParentIri ? { parentIssueIri: trimmedParentIri } : {}),
      ...(normalizedRelatedIris.length > 0
        ? { relatedIssueIris: normalizedRelatedIris }
        : {}),
    }

    return this.gateway.createIssue(normalizedCommand)
  }
}

export const createIssueUseCase = new CreateIssueUseCase()
