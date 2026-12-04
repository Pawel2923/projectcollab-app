import { err, type Result } from "@/shared/result"
import {
  createChatNotFoundError,
  createChatValidationError,
  type EditChatMessageError,
} from "../../domain/errors/chat-error"
import type { ChatMessage } from "../../domain/models/chat"
import type {
  ChatGatewayPort,
  EditChatMessageCommand,
} from "../../domain/ports/chat-gateway.port"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

export class EditChatMessageUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async execute(
    command: EditChatMessageCommand
  ): Promise<Result<ChatMessage, EditChatMessageError>> {
    if (!Number.isInteger(command.messageId) || command.messageId <= 0) {
      return err(createChatNotFoundError("Invalid message ID."))
    }

    const trimmed = command.content.trim()
    if (trimmed.length === 0) {
      return err(
        createChatValidationError(
          [
            {
              propertyPath: "content",
              message: "Message content cannot be empty.",
            },
          ],
          "Message content cannot be empty."
        )
      )
    }

    return this.gateway.editMessage({
      messageId: command.messageId,
      content: trimmed,
    })
  }
}

export const editChatMessageUseCase = new EditChatMessageUseCase()
