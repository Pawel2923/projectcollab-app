import { err, type Result } from "@/shared/result"
import {
  createChatValidationError,
  type SendChatMessageError,
} from "../../domain/errors/chat-error"
import type { ChatMessage } from "../../domain/models/chat"
import type {
  ChatGatewayPort,
  SendChatMessageCommand,
} from "../../domain/ports/chat-gateway.port"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

export class SendChatMessageUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async execute(
    command: SendChatMessageCommand
  ): Promise<Result<ChatMessage, SendChatMessageError>> {
    const trimmedContent = command.content.trim()
    if (!trimmedContent) {
      return err(
        createChatValidationError(
          [{ propertyPath: "content", message: "Message cannot be empty" }],
          "Message cannot be empty"
        )
      )
    }

    const parentIri = command.parentIri?.trim() || undefined

    return this.gateway.sendMessage({
      chatIri: command.chatIri,
      content: trimmedContent,
      ...(parentIri ? { parentIri } : {}),
    })
  }
}

export const sendChatMessageUseCase = new SendChatMessageUseCase()
