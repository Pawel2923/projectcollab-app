import { createFileRoute } from "@tanstack/react-router"
import {
  OrganizationDetailErrorState,
  OrganizationSettingsView,
  parseOrganizationId,
} from "@/features/organizations"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId/settings"
)({
  component: OrganizationSettingsRoute,
})

function OrganizationSettingsRoute() {
  const { organizationId } = Route.useParams()
  const parsedId = parseOrganizationId(organizationId)

  if (parsedId === null) {
    return <OrganizationDetailErrorState kind="not_found" />
  }

  return <OrganizationSettingsView organizationId={parsedId} />
}
