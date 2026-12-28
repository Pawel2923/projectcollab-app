import { err, type Result } from "@/shared/result"
import {
  createIssueValidationError,
  type IssueError,
} from "../../domain/errors/issue-error"
import type { IssueComment } from "../../domain/models/issue"
import type {
  CreateIssueCommentCommand,
  IssueGatewayPort,
  UpdateIssueCommentCommand,
} from "../../domain/ports/issue-gateway.port"
import { issueGateway as defaultIssueGateway } from "../../infrastructure/adapters/http-issue-gateway"

export class ListIssueCommentsUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    issueId: number
  ): Promise<Result<readonly IssueComment[], IssueError>> {
    return this.gateway.listIssueComments(issueId)
  }
}

export class CreateIssueCommentUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public async execute(
    command: CreateIssueCommentCommand
  ): Promise<Result<IssueComment, IssueError>> {
    const trimmed = command.content.trim()
    if (trimmed.length === 0) {
      return err(
        createIssueValidationError(
          [{ propertyPath: "content", message: "Comment cannot be empty." }],
          "Comment cannot be empty."
        )
      )
    }

    return this.gateway.createIssueComment({
      issueId: command.issueId,
      content: trimmed,
    })
  }
}

export class UpdateIssueCommentUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public async execute(
    command: UpdateIssueCommentCommand
  ): Promise<Result<IssueComment, IssueError>> {
    const trimmed = command.content.trim()
    if (trimmed.length === 0) {
      return err(
        createIssueValidationError(
          [{ propertyPath: "content", message: "Comment cannot be empty." }],
          "Comment cannot be empty."
        )
      )
    }

    return this.gateway.updateIssueComment({
      commentId: command.commentId,
      content: trimmed,
    })
  }
}

export class ArchiveIssueCommentUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(commentId: number): Promise<Result<void, IssueError>> {
    return this.gateway.archiveIssueComment(commentId)
  }
}

export const listIssueCommentsUseCase = new ListIssueCommentsUseCase()
export const createIssueCommentUseCase = new CreateIssueCommentUseCase()
export const updateIssueCommentUseCase = new UpdateIssueCommentUseCase()
export const archiveIssueCommentUseCase = new ArchiveIssueCommentUseCase()
