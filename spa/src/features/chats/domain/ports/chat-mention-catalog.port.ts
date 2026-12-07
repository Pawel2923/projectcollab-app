import type { Result } from "@/shared/result"
import type { ChatError } from "../errors/chat-error"
import type { ChatMentionResources } from "../models/chat-mention"

export interface FetchChatMentionResourcesParams {
  readonly organizationId: number
  readonly linkedProjectId?: number | null
}

export interface ChatMentionCatalogPort {
  fetchMentionResources(
    params: FetchChatMentionResourcesParams
  ): Promise<Result<ChatMentionResources, ChatError>>
}
