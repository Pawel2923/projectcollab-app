import { createFileRoute } from "@tanstack/react-router"
import {
  OrganizationDetailErrorState,
  OrganizationOverviewView,
  parseOrganizationId,
} from "@/features/organizations"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId/overview"
)({
  component: OrganizationOverviewRoute,
})

function OrganizationOverviewRoute() {
  const { organizationId } = Route.useParams()
  const parsedId = parseOrganizationId(organizationId)

  if (parsedId === null) {
    return <OrganizationDetailErrorState kind="not_found" />
  }

  return <OrganizationOverviewView organizationId={parsedId} />
}
