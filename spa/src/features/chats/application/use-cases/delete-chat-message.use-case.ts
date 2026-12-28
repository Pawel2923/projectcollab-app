import type { Result } from "@/shared/result"
import type { DeleteChatMessageError } from "../../domain/errors/chat-error"
import type { ChatMessage } from "../../domain/models/chat"
import type {
  ChatGatewayPort,
  DeleteChatMessageCommand,
} from "../../domain/ports/chat-gateway.port"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

export class DeleteChatMessageUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async execute(
    command: DeleteChatMessageCommand
  ): Promise<Result<ChatMessage, DeleteChatMessageError>> {
    return this.gateway.deleteMessage(command)
  }
}

export const deleteChatMessageUseCase = new DeleteChatMessageUseCase()
