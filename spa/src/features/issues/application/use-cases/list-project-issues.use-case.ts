import type { Result } from "@/shared/result"
import type { IssueError } from "../../domain/errors/issue-error"
import type { BoardIssue } from "../../domain/models/issue"
import type {
  IssueGatewayPort,
  ListProjectIssuesQuery,
} from "../../domain/ports/issue-gateway.port"
import { issueGateway as defaultIssueGateway } from "../../infrastructure/adapters/http-issue-gateway"

export class ListProjectIssuesUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public execute(
    query: ListProjectIssuesQuery
  ): Promise<Result<readonly BoardIssue[], IssueError>> {
    return this.gateway.listProjectIssues(query)
  }
}

export const listProjectIssuesUseCase = new ListProjectIssuesUseCase()
