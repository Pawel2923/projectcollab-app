import { createFileRoute } from "@tanstack/react-router"
import { parseOrganizationId } from "@/features/organizations"
import {
  ProjectDetailErrorState,
  ProjectOverviewView,
  parseProjectId,
} from "@/features/projects"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId_/projects/$projectId/summary/"
)({
  component: ProjectSummaryIndexRoute,
})

function ProjectSummaryIndexRoute() {
  const { organizationId, projectId } = Route.useParams()
  const parsedOrgId = parseOrganizationId(organizationId)
  const parsedProjectId = parseProjectId(projectId)

  if (parsedOrgId === null || parsedProjectId === null) {
    return (
      <ProjectDetailErrorState organizationId={parsedOrgId} kind="not_found" />
    )
  }

  return (
    <ProjectOverviewView
      organizationId={parsedOrgId}
      projectId={parsedProjectId}
    />
  )
}
