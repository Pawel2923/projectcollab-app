import { err, ok, type Result } from "@/shared/result"
import {
  createChatValidationError,
  type CreateChatError,
} from "../../domain/errors/chat-error"
import type { Chat, CreateDirectChatOutcome } from "../../domain/models/chat"
import type { ChatGatewayPort } from "../../domain/ports/chat-gateway.port"
import { buildDirectChatInternalName } from "../../domain/services/chat-naming"
import { findExistingDirectChat } from "../../domain/services/chat-selection"
import { chatGateway as defaultChatGateway } from "../../infrastructure/adapters/http-chat-gateway"

export interface CreateDirectChatCommand {
  readonly organizationId: number
  readonly currentUserId: number
  readonly targetUserId: number
  readonly targetEmail: string
  readonly existingChats?: readonly Chat[]
}

export class CreateDirectChatUseCase {
  private readonly gateway: ChatGatewayPort

  constructor(gateway: ChatGatewayPort = defaultChatGateway) {
    this.gateway = gateway
  }

  public async execute(
    command: CreateDirectChatCommand
  ): Promise<Result<CreateDirectChatOutcome, CreateChatError>> {
    const normalizedEmail = command.targetEmail.trim()

    if (
      !Number.isInteger(command.organizationId) ||
      command.organizationId <= 0 ||
      !Number.isInteger(command.currentUserId) ||
      command.currentUserId <= 0 ||
      !Number.isInteger(command.targetUserId) ||
      command.targetUserId <= 0 ||
      command.currentUserId === command.targetUserId ||
      normalizedEmail.length === 0
    ) {
      return err(
        createChatValidationError(
          [
            {
              propertyPath: "targetUserId",
              message: "Select another organization member.",
            },
          ],
          "Select another organization member."
        )
      )
    }

    const existing = findExistingDirectChat(
      command.existingChats ?? [],
      command.currentUserId,
      command.targetUserId
    )
    if (existing) {
      return ok(Object.freeze({ chat: existing, wasCreated: false }))
    }

    const internalName = buildDirectChatInternalName(
      command.currentUserId,
      command.targetUserId
    )

    const result = await this.gateway.createChat({
      organizationId: command.organizationId,
      type: "direct",
      name: internalName,
      memberEmails: [normalizedEmail],
    })

    if (!result.ok) {
      return result
    }

    return ok(Object.freeze({ chat: result.value, wasCreated: true }))
  }
}

export const createDirectChatUseCase = new CreateDirectChatUseCase()
