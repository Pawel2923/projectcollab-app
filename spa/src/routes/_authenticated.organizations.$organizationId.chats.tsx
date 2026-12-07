import { createFileRoute, Outlet } from "@tanstack/react-router"
import { OrganizationChatsLayout } from "@/features/chats"
import {
  OrganizationDetailErrorState,
  parseOrganizationId,
} from "@/features/organizations"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId/chats"
)({
  component: OrganizationChatsRouteLayout,
})

function OrganizationChatsRouteLayout() {
  const { organizationId } = Route.useParams()
  const parsedId = parseOrganizationId(organizationId)

  if (parsedId === null) {
    return <OrganizationDetailErrorState kind="not_found" />
  }

  return (
    <OrganizationChatsLayout organizationId={parsedId}>
      <Outlet />
    </OrganizationChatsLayout>
  )
}
