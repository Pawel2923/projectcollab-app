import { createFileRoute } from "@tanstack/react-router"
import { GeneralChatView } from "@/features/chats"
import {
  OrganizationDetailErrorState,
  parseOrganizationId,
} from "@/features/organizations"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId/chats"
)({
  component: OrganizationChatsRoute,
})

function OrganizationChatsRoute() {
  const { organizationId } = Route.useParams()
  const parsedId = parseOrganizationId(organizationId)

  if (parsedId === null) {
    return <OrganizationDetailErrorState kind="not_found" />
  }

  return <GeneralChatView organizationId={parsedId} />
}
