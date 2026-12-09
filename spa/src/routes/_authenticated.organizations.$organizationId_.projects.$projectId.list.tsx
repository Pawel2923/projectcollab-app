import { createFileRoute } from "@tanstack/react-router"
import { IssuesListView } from "@/features/issues"
import { parseOrganizationId } from "@/features/organizations"
import { ProjectDetailErrorState, parseProjectId } from "@/features/projects"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId_/projects/$projectId/list"
)({
  component: ProjectIssuesListRoute,
})

function ProjectIssuesListRoute() {
  const { organizationId, projectId } = Route.useParams()
  const parsedOrgId = parseOrganizationId(organizationId)
  const parsedProjectId = parseProjectId(projectId)

  if (parsedOrgId === null || parsedProjectId === null) {
    return (
      <ProjectDetailErrorState organizationId={parsedOrgId} kind="not_found" />
    )
  }

  return (
    <IssuesListView organizationId={parsedOrgId} projectId={parsedProjectId} />
  )
}
