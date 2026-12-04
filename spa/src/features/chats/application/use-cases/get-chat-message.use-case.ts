import { err, type Result } from "@/shared/result"
import {
  createChatNotFoundError,
  type GetChatMessageError,
} from "../../domain/errors/chat-error"
import type { ChatMessage } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

export class GetChatMessageUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async execute(
    messageIri: string
  ): Promise<Result<ChatMessage, GetChatMessageError>> {
    const trimmedIri = messageIri.trim()
    if (!trimmedIri) {
      return err(createChatNotFoundError("Message IRI is required"))
    }

    return this.gateway.getMessageByIri(trimmedIri)
  }
}

export const getChatMessageUseCase = new GetChatMessageUseCase()
