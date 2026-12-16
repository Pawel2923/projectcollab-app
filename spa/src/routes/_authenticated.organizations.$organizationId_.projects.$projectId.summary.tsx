import { createFileRoute, Outlet } from "@tanstack/react-router"
import { parseOrganizationId } from "@/features/organizations"
import {
  ProjectDetailErrorState,
  ProjectSummaryLayout,
  parseProjectId,
} from "@/features/projects"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId_/projects/$projectId/summary"
)({
  component: ProjectSummaryRouteLayout,
})

function ProjectSummaryRouteLayout() {
  const { organizationId, projectId } = Route.useParams()
  const parsedOrgId = parseOrganizationId(organizationId)
  const parsedProjectId = parseProjectId(projectId)

  if (parsedOrgId === null || parsedProjectId === null) {
    return (
      <ProjectDetailErrorState organizationId={parsedOrgId} kind="not_found" />
    )
  }

  return (
    <ProjectSummaryLayout
      organizationId={parsedOrgId}
      projectId={parsedProjectId}
    >
      <Outlet />
    </ProjectSummaryLayout>
  )
}
