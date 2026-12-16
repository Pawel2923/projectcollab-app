import { createFileRoute, Outlet } from "@tanstack/react-router"
import {
  OrganizationDetailErrorState,
  OrganizationDetailsLayout,
  parseOrganizationId,
} from "@/features/organizations"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId"
)({
  component: OrganizationDetailsRouteLayout,
})

function OrganizationDetailsRouteLayout() {
  const { organizationId } = Route.useParams()
  const parsedId = parseOrganizationId(organizationId)

  if (parsedId === null) {
    return <OrganizationDetailErrorState kind="not_found" />
  }

  return (
    <OrganizationDetailsLayout organizationId={parsedId}>
      <Outlet />
    </OrganizationDetailsLayout>
  )
}
