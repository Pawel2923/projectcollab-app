import { apiClient as defaultApiClient, isApiError } from "@/shared/api"
import { err, ok, type Result } from "@/shared/result"
import {
  createChatNotFoundError,
  createChatValidationError,
  createForbiddenChatError,
  createTooManyRequestsChatError,
  createUnexpectedChatError,
  type ChatError,
  type DeleteChatMessageError,
  type GetChatMessageError,
  type SendChatMessageError,
} from "../../domain/errors/chat-error"
import type {
  Chat,
  ChatMessage,
  OlderMessagesProbe,
} from "../../domain/models/chat"
import type {
  ChatGatewayPort,
  DeleteChatMessageCommand,
  ListChatMessagesWindowParams,
  ListUserOrganizationChatsParams,
  ProbeOlderMessagesParams,
  SendChatMessageCommand,
} from "../../domain/ports/chat-gateway.port"
import type {
  ApiChatDto,
  ApiChatMessageDto,
  ApiHydraCollectionDto,
} from "../dto/chat-api.dto"
import { ChatMapper } from "../mappers/chat.mapper"

interface HttpChatGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
}

function normalizeCoreApiPath(iri: string): string {
  const trimmed = iri.trim()
  if (trimmed.startsWith("/core-api/")) {
    return trimmed
  }
  if (trimmed.startsWith("/")) {
    return `/core-api${trimmed}`
  }
  return `/core-api/${trimmed}`
}

function mapCommonApiError(error: unknown, fallbackMessage: string): ChatError {
  if (isApiError(error)) {
    if (error.status === 403) {
      return createForbiddenChatError(error.message)
    }
    if (error.status === 404) {
      return createChatNotFoundError(error.message)
    }
    if (error.status === 422) {
      return createChatValidationError(error.violations, error.message)
    }
    if (error.status === 429) {
      return createTooManyRequestsChatError(error.message)
    }
    return createUnexpectedChatError(error.message)
  }

  if (error instanceof Error) {
    return createUnexpectedChatError(error.message)
  }

  return createUnexpectedChatError(fallbackMessage)
}

function mapNonValidationApiError(
  error: unknown,
  fallbackMessage: string
): GetChatMessageError {
  const mapped = mapCommonApiError(error, fallbackMessage)
  if (mapped.kind === "validation_error") {
    return createUnexpectedChatError(mapped.message)
  }
  return mapped
}

export class HttpChatGateway implements ChatGatewayPort {
  private readonly client: typeof defaultApiClient

  constructor(dependencies: HttpChatGatewayDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
  }

  public async listUserOrganizationChats(
    params: ListUserOrganizationChatsParams
  ): Promise<Result<readonly Chat[], ChatError>> {
    try {
      const response = await this.client.get<ApiHydraCollectionDto<ApiChatDto>>(
        `/core-api/chats?organizationId=${params.organizationId}&chatMembers.member=${params.memberUserId}`
      )
      return ok(ChatMapper.toChats(response))
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to load chats"))
    }
  }

  public async listMessages(
    params: ListChatMessagesWindowParams
  ): Promise<Result<readonly ChatMessage[], ChatError>> {
    try {
      const searchParams = new URLSearchParams()
      searchParams.set("chat", String(params.chatId))
      searchParams.set("order[createdAt]", "desc")
      if (params.createdAfterIso) {
        searchParams.set("createdAt[after]", params.createdAfterIso)
      }
      if (params.createdBeforeIso) {
        searchParams.set("createdAt[before]", params.createdBeforeIso)
      }
      searchParams.set("pagination", "false")

      const response = await this.client.get<
        ApiHydraCollectionDto<ApiChatMessageDto>
      >(`/core-api/messages?${searchParams.toString()}`)

      return ok(ChatMapper.toChatMessages(response))
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to load chat messages"))
    }
  }

  public async countMessages(
    chatId: number
  ): Promise<Result<number, ChatError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiChatMessageDto>
      >(`/core-api/messages?chat=${chatId}&itemsPerPage=1&pagination=true`)

      return ok(ChatMapper.extractTotalItems(response))
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to count chat messages"))
    }
  }

  public async probeOlderMessages(
    params: ProbeOlderMessagesParams
  ): Promise<Result<OlderMessagesProbe, ChatError>> {
    try {
      const searchParams = new URLSearchParams()
      searchParams.set("chat", String(params.chatId))
      searchParams.set("order[createdAt]", "desc")
      searchParams.set("createdAt[strictly_before]", params.strictlyBeforeIso)
      searchParams.set("itemsPerPage", "1")
      searchParams.set("pagination", "true")

      const response = await this.client.get<
        ApiHydraCollectionDto<ApiChatMessageDto>
      >(`/core-api/messages?${searchParams.toString()}`)

      const messages = ChatMapper.toChatMessages(response)
      const totalOlderMessages = ChatMapper.extractTotalItems(response)

      return ok(
        Object.freeze({
          latestMessage: messages[0] ?? null,
          totalOlderMessages,
        })
      )
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to probe older messages"))
    }
  }

  public async getMessageByIri(
    messageIri: string
  ): Promise<Result<ChatMessage, GetChatMessageError>> {
    try {
      const response = await this.client.get<ApiChatMessageDto>(
        normalizeCoreApiPath(messageIri)
      )
      return ok(ChatMapper.toChatMessage(response))
    } catch (error: unknown) {
      return err(mapNonValidationApiError(error, "Failed to load message"))
    }
  }

  public async sendMessage(
    command: SendChatMessageCommand
  ): Promise<Result<ChatMessage, SendChatMessageError>> {
    try {
      const body: Record<string, string> = {
        content: command.content,
        chat: command.chatIri,
      }
      if (command.parentIri) {
        body.parent = command.parentIri
      }

      const response = await this.client.post<ApiChatMessageDto>(
        "/core-api/messages",
        body,
        {
          headers: {
            "Content-Type": "application/ld+json",
            Accept: "application/ld+json",
          },
        }
      )

      return ok(ChatMapper.toChatMessage(response))
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to send message"))
    }
  }

  public async deleteMessage(
    command: DeleteChatMessageCommand
  ): Promise<Result<ChatMessage, DeleteChatMessageError>> {
    try {
      const response = await this.client.patch<ApiChatMessageDto>(
        `/core-api/messages/${command.messageId}`,
        { isDeleted: true },
        {
          headers: {
            "Content-Type": "application/merge-patch+json",
            Accept: "application/ld+json",
          },
        }
      )

      return ok(ChatMapper.toChatMessage(response))
    } catch (error: unknown) {
      return err(mapNonValidationApiError(error, "Failed to delete message"))
    }
  }
}

export const chatGateway = new HttpChatGateway()
