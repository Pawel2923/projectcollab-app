import { err, type Result } from "@/shared/result"
import {
  createChatMemberAlreadyExistsError,
  createChatValidationError,
  createForbiddenChatError,
  type InviteChatMemberError,
} from "../../domain/errors/chat-error"
import type { Chat } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { canInviteMembersToChat } from "../../domain/services/chat-permissions"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

export interface InviteChatMemberInput {
  readonly chat: Chat
  readonly inviterUserId: number
  readonly targetUserId: number
  readonly targetUserIri: string
}

export class InviteChatMemberUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async execute(
    input: InviteChatMemberInput
  ): Promise<Result<void, InviteChatMemberError>> {
    if (!canInviteMembersToChat(input.chat, input.inviterUserId)) {
      return err(
        createForbiddenChatError(
          "You do not have permission to invite members to this chat."
        )
      )
    }

    const normalizedUserIri = input.targetUserIri.trim()
    if (
      !Number.isInteger(input.targetUserId) ||
      input.targetUserId <= 0 ||
      normalizedUserIri.length === 0
    ) {
      return err(
        createChatValidationError(
          [
            {
              propertyPath: "member",
              message: "Select a member to invite.",
            },
          ],
          "Select a member to invite."
        )
      )
    }

    const alreadyMember = input.chat.chatMembers.some(
      (chatMember) => chatMember.member.id === input.targetUserId
    )
    if (alreadyMember) {
      return err(
        createChatMemberAlreadyExistsError(
          "User is already a member of this chat."
        )
      )
    }

    return this.gateway.inviteMember({
      chatIri: input.chat.iri,
      memberUserIri: normalizedUserIri,
    })
  }
}

export const inviteChatMemberUseCase = new InviteChatMemberUseCase()
