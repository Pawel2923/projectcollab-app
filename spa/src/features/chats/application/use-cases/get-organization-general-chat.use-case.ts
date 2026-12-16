import { ok, type Result } from "@/shared/result"
import type { ChatError } from "../../domain/errors/chat-error"
import type { Chat } from "../../domain/models/chat"
import type {
  ChatGatewayPort,
  ListUserOrganizationChatsParams,
} from "../../domain/ports/chat-gateway.port"
import { findGeneralChat } from "../../domain/services/chat-selection"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

export class GetOrganizationGeneralChatUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async execute(
    params: ListUserOrganizationChatsParams
  ): Promise<Result<Chat | null, ChatError>> {
    const result = await this.gateway.listUserOrganizationChats(params)
    if (!result.ok) {
      return result
    }

    return ok(findGeneralChat(result.value))
  }
}

export const getOrganizationGeneralChatUseCase =
  new GetOrganizationGeneralChatUseCase()
