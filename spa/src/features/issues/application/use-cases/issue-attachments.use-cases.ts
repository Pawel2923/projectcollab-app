import { err, type Result } from "@/shared/result"
import {
  createIssueValidationError,
  type IssueError,
} from "../../domain/errors/issue-error"
import type { IssueAttachment } from "../../domain/models/issue"
import type {
  IssueGatewayPort,
  UploadIssueAttachmentCommand,
} from "../../domain/ports/issue-gateway.port"
import { validateAttachmentFile } from "../../domain/services/issue-attachments"
import { issueGateway as defaultIssueGateway } from "../../infrastructure/adapters/http-issue-gateway"

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0
}

export class UploadIssueAttachmentUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public async execute(
    command: UploadIssueAttachmentCommand
  ): Promise<Result<IssueAttachment, IssueError>> {
    if (!isPositiveInteger(command.issueId) || command.issueIri.trim() === "") {
      return err(
        createIssueValidationError(
          [{ propertyPath: "issue", message: "Valid issue is required." }],
          "Valid issue is required."
        )
      )
    }

    const validation = validateAttachmentFile(command.file)
    if (!validation.ok) {
      return validation
    }

    return this.gateway.uploadIssueAttachment(command)
  }
}

export class DownloadIssueAttachmentUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public async execute(
    attachmentId: number
  ): Promise<Result<Blob, IssueError>> {
    if (!isPositiveInteger(attachmentId)) {
      return err(
        createIssueValidationError([], "Valid attachment identifier required.")
      )
    }

    return this.gateway.downloadIssueAttachment(attachmentId)
  }
}

export class DeleteIssueAttachmentUseCase {
  private readonly gateway: IssueGatewayPort

  constructor(gateway: IssueGatewayPort = defaultIssueGateway) {
    this.gateway = gateway
  }

  public async execute(
    attachmentId: number
  ): Promise<Result<void, IssueError>> {
    if (!isPositiveInteger(attachmentId)) {
      return err(
        createIssueValidationError([], "Valid attachment identifier required.")
      )
    }

    return this.gateway.deleteIssueAttachment(attachmentId)
  }
}

export const uploadIssueAttachmentUseCase = new UploadIssueAttachmentUseCase()
export const downloadIssueAttachmentUseCase =
  new DownloadIssueAttachmentUseCase()
export const deleteIssueAttachmentUseCase = new DeleteIssueAttachmentUseCase()
