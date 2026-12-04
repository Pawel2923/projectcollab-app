import { err, type Result } from "@/shared/result"
import {
  createChatNameConflictError,
  createChatValidationError,
  type CreateChatError,
} from "../../domain/errors/chat-error"
import type { Chat } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

const MAX_CHAT_NAME_LENGTH = 255

export interface CreateGroupChatCommand {
  readonly organizationId: number
  readonly currentUserEmail: string
  readonly name: string
  readonly memberEmails: readonly string[]
  readonly existingChats?: readonly Chat[]
}

export class CreateGroupChatUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async execute(
    command: CreateGroupChatCommand
  ): Promise<Result<Chat, CreateChatError>> {
    const trimmedName = command.name.trim()
    if (trimmedName.length === 0 || trimmedName.length > MAX_CHAT_NAME_LENGTH) {
      return err(
        createChatValidationError(
          [
            {
              propertyPath: "name",
              message: "Chat name is required.",
            },
          ],
          "Chat name is required."
        )
      )
    }

    const normalizedCurrentEmail = command.currentUserEmail.trim().toLowerCase()
    const uniqueEmails: string[] = []
    const seen = new Set<string>()

    for (const rawEmail of command.memberEmails) {
      const trimmed = rawEmail.trim()
      const lowered = trimmed.toLowerCase()
      if (
        trimmed.length === 0 ||
        lowered === normalizedCurrentEmail ||
        seen.has(lowered)
      ) {
        continue
      }
      seen.add(lowered)
      uniqueEmails.push(trimmed)
    }

    if (uniqueEmails.length === 0) {
      return err(
        createChatValidationError(
          [
            {
              propertyPath: "memberEmails",
              message: "Select at least one participant.",
            },
          ],
          "Select at least one participant."
        )
      )
    }

    const duplicate = (command.existingChats ?? []).some(
      (chat) =>
        chat.organizationId === command.organizationId &&
        chat.name.trim().toLowerCase() === trimmedName.toLowerCase()
    )
    if (duplicate) {
      return err(
        createChatNameConflictError(
          "A chat with this name already exists in the organization."
        )
      )
    }

    return this.gateway.createChat({
      organizationId: command.organizationId,
      type: "group",
      name: trimmedName,
      memberEmails: uniqueEmails,
    })
  }
}

export const createGroupChatUseCase = new CreateGroupChatUseCase()
