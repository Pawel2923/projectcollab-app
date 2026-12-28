import { err, ok, type Result } from "@/shared/result"
import {
  createChatNotFoundError,
  type GetChatError,
} from "../../domain/errors/chat-error"
import type { Chat } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { doesChatBelongToOrganization } from "../../domain/services/chat-selection"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

export interface GetChatParams {
  readonly organizationId: number
  readonly chatId: number
}

export class GetChatUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async execute(
    params: GetChatParams
  ): Promise<Result<Chat, GetChatError>> {
    if (
      !Number.isInteger(params.organizationId) ||
      params.organizationId <= 0 ||
      !Number.isInteger(params.chatId) ||
      params.chatId <= 0
    ) {
      return err(createChatNotFoundError("Chat not found."))
    }

    const result = await this.gateway.getChat(params.chatId)
    if (!result.ok) {
      return result
    }

    if (!doesChatBelongToOrganization(result.value, params.organizationId)) {
      return err(
        createChatNotFoundError("Chat does not belong to organization.")
      )
    }

    return ok(result.value)
  }
}

export const getChatUseCase = new GetChatUseCase()
