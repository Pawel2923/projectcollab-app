import { err, type Result } from "@/shared/result"
import {
  createChatNotFoundError,
  type ChatError,
} from "../../domain/errors/chat-error"
import type { Chat } from "../../domain/models/chat"
import type {
  ChatGatewayPort,
  ListUserOrganizationChatsParams,
} from "../../domain/ports/chat-gateway.port"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

export class ListUserOrganizationChatsUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async execute(
    params: ListUserOrganizationChatsParams
  ): Promise<Result<readonly Chat[], ChatError>> {
    if (
      !Number.isInteger(params.organizationId) ||
      params.organizationId <= 0 ||
      !Number.isInteger(params.memberUserId) ||
      params.memberUserId <= 0
    ) {
      return err(createChatNotFoundError("Invalid organization or user ID."))
    }

    return this.gateway.listUserOrganizationChats(params)
  }
}

export const listUserOrganizationChatsUseCase =
  new ListUserOrganizationChatsUseCase()
