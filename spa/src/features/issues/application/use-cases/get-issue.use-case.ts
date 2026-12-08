import type { Result } from "@/shared/result"
import type { IssueError } from "../../domain/errors/issue-error"
import type { IssueDetail } from "../../domain/models/issue"
import type { IssueGatewayPort } from "../../domain/ports/issue-gateway.port"
import { issueGateway as defaultIssueGateway } from "../../infrastructure/adapters/http-issue-gateway"

export class GetIssueUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(issueId: number): Promise<Result<IssueDetail, IssueError>> {
    return this.gateway.getIssue(issueId)
  }
}

export const getIssueUseCase = new GetIssueUseCase()
