import { err, type Result } from "@/shared/result"
import {
  createChatNotFoundError,
  createChatValidationError,
  createForbiddenChatError,
  type RemoveChatMemberError,
} from "../../domain/errors/chat-error"
import type { Chat } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import {
  canRemoveChatParticipant,
  canRemoveMembersFromChat,
} from "../../domain/services/chat-permissions"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

export interface RemoveChatMemberInput {
  readonly chat: Chat
  readonly actorUserId: number
  readonly chatMemberId: number
}

export class RemoveChatMemberUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async execute(
    input: RemoveChatMemberInput
  ): Promise<Result<void, RemoveChatMemberError>> {
    if (!canRemoveMembersFromChat(input.chat, input.actorUserId)) {
      return err(
        createForbiddenChatError(
          "Only the group chat creator can remove participants."
        )
      )
    }

    if (!Number.isInteger(input.chatMemberId) || input.chatMemberId <= 0) {
      return err(
        createChatValidationError(
          [
            {
              propertyPath: "chatMember",
              message: "Select a participant to remove.",
            },
          ],
          "Select a participant to remove."
        )
      )
    }

    const targetMembership = input.chat.chatMembers.find(
      (chatMember) => chatMember.id === input.chatMemberId
    )
    if (!targetMembership) {
      return err(
        createChatNotFoundError("Participant is not a member of this chat.")
      )
    }

    if (
      !canRemoveChatParticipant(input.chat, input.actorUserId, targetMembership)
    ) {
      return err(
        createForbiddenChatError(
          "Group chat creator cannot be removed from the chat."
        )
      )
    }

    return this.gateway.removeMember({
      chatMemberId: input.chatMemberId,
    })
  }
}

export const removeChatMemberUseCase = new RemoveChatMemberUseCase()
