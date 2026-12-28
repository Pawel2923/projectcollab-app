import { useQuery, type UseQueryResult } from "@tanstack/react-query"
import { chatKeys } from "../../application/chat-keys"
import { getOrganizationGeneralChatUseCase } from "../../application/use-cases/get-organization-general-chat.use-case"
import type { ChatError } from "../../domain/errors/chat-error"
import type { Chat } from "../../domain/models/chat"

export function useOrganizationGeneralChatQuery(
  organizationId: number,
  currentUserId: number | null
): UseQueryResult<Chat | null, ChatError> {
  return useQuery({
    queryKey: chatKeys.generalChat(organizationId, currentUserId ?? 0),
    enabled: organizationId > 0 && currentUserId !== null,
    queryFn: async () => {
      if (currentUserId === null) {
        return null
      }

      const result = await getOrganizationGeneralChatUseCase.execute({
        organizationId,
        memberUserId: currentUserId,
      })

      if (!result.ok) {
        throw result.error
      }

      return result.value
    },
  })
}
