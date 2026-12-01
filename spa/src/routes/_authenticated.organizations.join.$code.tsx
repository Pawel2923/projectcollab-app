import { createFileRoute } from "@tanstack/react-router"
import { JoinOrganizationInvitationView } from "@/features/organizations"

export const Route = createFileRoute(
  "/_authenticated/organizations/join/$code"
)({
  component: JoinOrganizationInvitationRouteComponent,
})

function JoinOrganizationInvitationRouteComponent() {
  const { code } = Route.useParams()
  return <JoinOrganizationInvitationView code={code} />
}
