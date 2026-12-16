import type { Result } from "@/shared/result"
import type { IssueError } from "../../domain/errors/issue-error"
import type { IssueGatewayPort } from "../../domain/ports/issue-gateway.port"
import { issueGateway as defaultIssueGateway } from "../../infrastructure/adapters/http-issue-gateway"

export class ArchiveIssueUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(issueId: number): Promise<Result<void, IssueError>> {
    return this.gateway.archiveIssue(issueId)
  }
}

export const archiveIssueUseCase = new ArchiveIssueUseCase()
