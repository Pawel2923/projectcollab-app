import type { Result } from "@/shared/result"
import type {
  ChatError,
  DeleteChatMessageError,
  GetChatMessageError,
  SendChatMessageError,
} from "../errors/chat-error"
import type { Chat, ChatMessage, OlderMessagesProbe } from "../models/chat"

export interface ListUserOrganizationChatsParams {
  readonly organizationId: number
  readonly memberUserId: number
}

export interface ListChatMessagesWindowParams {
  readonly chatId: number
  readonly createdAfterIso?: string
  readonly createdBeforeIso?: string
}

export interface ProbeOlderMessagesParams {
  readonly chatId: number
  readonly strictlyBeforeIso: string
}

export interface SendChatMessageCommand {
  readonly chatIri: string
  readonly content: string
  readonly parentIri?: string | null
}

export interface DeleteChatMessageCommand {
  readonly messageId: number
}

export interface ChatGatewayPort {
  listUserOrganizationChats(
    params: ListUserOrganizationChatsParams
  ): Promise<Result<readonly Chat[], ChatError>>

  listMessages(
    params: ListChatMessagesWindowParams
  ): Promise<Result<readonly ChatMessage[], ChatError>>

  countMessages(chatId: number): Promise<Result<number, ChatError>>

  probeOlderMessages(
    params: ProbeOlderMessagesParams
  ): Promise<Result<OlderMessagesProbe, ChatError>>

  getMessageByIri(
    messageIri: string
  ): Promise<Result<ChatMessage, GetChatMessageError>>

  sendMessage(
    command: SendChatMessageCommand
  ): Promise<Result<ChatMessage, SendChatMessageError>>

  deleteMessage(
    command: DeleteChatMessageCommand
  ): Promise<Result<ChatMessage, DeleteChatMessageError>>
}
