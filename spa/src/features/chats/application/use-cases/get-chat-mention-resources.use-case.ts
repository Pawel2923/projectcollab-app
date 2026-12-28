import { ok, type Result } from "@/shared/result"
import type { ChatError } from "../../domain/errors/chat-error"
import {
  EMPTY_CHAT_MENTION_RESOURCES,
  type ChatMentionResources,
} from "../../domain/models/chat-mention"
import type {
  ChatMentionCatalogPort,
  FetchChatMentionResourcesParams,
} from "../../domain/ports/chat-mention-catalog.port"
import { chatMentionCatalogAdapter as defaultMentionCatalogAdapter } from "../../infrastructure/adapters/http-chat-mention-catalog"

export class GetChatMentionResourcesUseCase {
  private readonly catalogPort: ChatMentionCatalogPort

  constructor(
    catalogPort: ChatMentionCatalogPort = defaultMentionCatalogAdapter
  ) {
    this.catalogPort = catalogPort
  }

  public async execute(
    params: FetchChatMentionResourcesParams
  ): Promise<Result<ChatMentionResources, ChatError>> {
    if (
      !Number.isSafeInteger(params.organizationId) ||
      params.organizationId <= 0
    ) {
      return ok(EMPTY_CHAT_MENTION_RESOURCES)
    }

    return this.catalogPort.fetchMentionResources(params)
  }
}

export const getChatMentionResourcesUseCase =
  new GetChatMentionResourcesUseCase()
