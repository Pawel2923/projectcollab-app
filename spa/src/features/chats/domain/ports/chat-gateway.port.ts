import type { Result } from "@/shared/result"
import type {
  ChatError,
  CreateChatError,
  DeleteChatMessageError,
  EditChatMessageError,
  GetChatError,
  GetChatMessageError,
  InviteChatMemberError,
  RemoveChatMemberError,
  SendChatMessageError,
} from "../errors/chat-error"
import type { Chat, ChatMessage, OlderMessagesProbe } from "../models/chat"

export interface ListUserOrganizationChatsParams {
  readonly organizationId: number
  readonly memberUserId: number
}

export interface CreateChatGatewayCommand {
  readonly organizationId: number
  readonly type: "direct" | "group"
  readonly name: string
  readonly memberEmails: readonly string[]
}

export interface InviteChatMemberCommand {
  readonly chatIri: string
  readonly memberUserIri: string
}

export interface RemoveChatMemberCommand {
  readonly chatMemberId: number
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

export interface EditChatMessageCommand {
  readonly messageId: number
  readonly content: string
}

export interface DeleteChatMessageCommand {
  readonly messageId: number
}

export interface ChatGatewayPort {
  listUserOrganizationChats(
    params: ListUserOrganizationChatsParams
  ): Promise<Result<readonly Chat[], ChatError>>

  getChat(chatId: number): Promise<Result<Chat, GetChatError>>

  createChat(
    command: CreateChatGatewayCommand
  ): Promise<Result<Chat, CreateChatError>>

  inviteMember(
    command: InviteChatMemberCommand
  ): Promise<Result<void, InviteChatMemberError>>

  removeMember(
    command: RemoveChatMemberCommand
  ): Promise<Result<void, RemoveChatMemberError>>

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

  editMessage(
    command: EditChatMessageCommand
  ): Promise<Result<ChatMessage, EditChatMessageError>>

  deleteMessage(
    command: DeleteChatMessageCommand
  ): Promise<Result<ChatMessage, DeleteChatMessageError>>
}
