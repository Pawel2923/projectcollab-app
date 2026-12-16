import * as React from "react"
import { useQuery, type UseQueryResult } from "@tanstack/react-query"
import { m } from "@/paraglide/messages"
import { chatKeys } from "../../application/chat-keys"
import { getChatMentionResourcesUseCase } from "../../application/use-cases/get-chat-mention-resources.use-case"
import type { ChatError } from "../../domain/errors/chat-error"
import type { Chat } from "../../domain/models/chat"
import {
  EMPTY_CHAT_MENTION_RESOURCES,
  type ChatMentionCatalog,
  type ChatMentionResources,
} from "../../domain/models/chat-mention"
import { buildChatMentionCatalog } from "../../domain/services/chat-mentions"
import { useUserOrganizationChatsQuery } from "./use-organization-chats"

const MENTION_RESOURCES_STALE_TIME_MS = 60_000

export function useChatMentionResourcesQuery(
  organizationId: number,
  linkedProjectId: number | null = null
): UseQueryResult<ChatMentionResources, ChatError> {
  return useQuery({
    queryKey: chatKeys.mentionResources(organizationId, linkedProjectId),
    enabled: organizationId > 0,
    staleTime: MENTION_RESOURCES_STALE_TIME_MS,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const result = await getChatMentionResourcesUseCase.execute({
        organizationId,
        linkedProjectId,
      })

      if (!result.ok) {
        throw result.error
      }

      return result.value
    },
  })
}

export interface UseChatMentionCatalogParams {
  readonly organizationId: number
  readonly chat: Chat | null
  readonly currentUserId: number | null
}

export function useChatMentionCatalog({
  organizationId,
  chat,
  currentUserId,
}: UseChatMentionCatalogParams): ChatMentionCatalog {
  const linkedProjectId = chat?.linkedProjectId ?? null
  const resourcesQuery = useChatMentionResourcesQuery(
    organizationId,
    linkedProjectId
  )
  const organizationChatsQuery = useUserOrganizationChatsQuery(
    organizationId,
    currentUserId
  )

  const generalChatLabel = m.chat_general_default_name()
  const resources = resourcesQuery.data ?? EMPTY_CHAT_MENTION_RESOURCES
  const organizationChats = React.useMemo(() => {
    const cachedChats = organizationChatsQuery.data ?? []
    if (chat && !cachedChats.some((item) => item.id === chat.id)) {
      return [...cachedChats, chat]
    }
    return cachedChats
  }, [organizationChatsQuery.data, chat])

  return React.useMemo(
    () =>
      buildChatMentionCatalog({
        chat,
        organizationChats,
        resources,
        currentUserId: currentUserId ?? 0,
        generalChatLabel,
      }),
    [chat, organizationChats, resources, currentUserId, generalChatLabel]
  )
}
