import { createFileRoute } from "@tanstack/react-router"
import { ChatConversationView, parseChatId } from "@/features/chats"
import {
  OrganizationDetailErrorState,
  parseOrganizationId,
} from "@/features/organizations"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId/chats/$chatId"
)({
  component: OrganizationChatDetailRoute,
})

function OrganizationChatDetailRoute() {
  const { organizationId, chatId } = Route.useParams()
  const parsedOrganizationId = parseOrganizationId(organizationId)
  const parsedChatId = parseChatId(chatId)

  if (parsedOrganizationId === null || parsedChatId === null) {
    return <OrganizationDetailErrorState kind="not_found" />
  }

  return (
    <ChatConversationView
      organizationId={parsedOrganizationId}
      chatId={parsedChatId}
    />
  )
}
