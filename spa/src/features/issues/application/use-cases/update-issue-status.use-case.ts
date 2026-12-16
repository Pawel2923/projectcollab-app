import type { Result } from "@/shared/result"
import type { IssueError } from "../../domain/errors/issue-error"
import type { BoardIssue } from "../../domain/models/issue"
import type {
  IssueGatewayPort,
  UpdateIssueStatusCommand,
} from "../../domain/ports/issue-gateway.port"
import { issueGateway as defaultIssueGateway } from "../../infrastructure/adapters/http-issue-gateway"

export class UpdateIssueStatusUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    command: UpdateIssueStatusCommand
  ): Promise<Result<BoardIssue, IssueError>> {
    return this.gateway.updateIssueStatus(command)
  }
}

export const updateIssueStatusUseCase = new UpdateIssueStatusUseCase()
