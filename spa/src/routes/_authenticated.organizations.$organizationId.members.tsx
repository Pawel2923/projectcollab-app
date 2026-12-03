import { createFileRoute } from "@tanstack/react-router"
import {
  OrganizationDetailErrorState,
  OrganizationMembersView,
  parseOrganizationId,
} from "@/features/organizations"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId/members"
)({
  component: OrganizationMembersRoute,
})

function OrganizationMembersRoute() {
  const { organizationId } = Route.useParams()
  const parsedId = parseOrganizationId(organizationId)

  if (parsedId === null) {
    return <OrganizationDetailErrorState kind="not_found" />
  }

  return <OrganizationMembersView organizationId={parsedId} />
}
