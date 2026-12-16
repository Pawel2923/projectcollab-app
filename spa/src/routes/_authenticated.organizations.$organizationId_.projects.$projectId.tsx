import { createFileRoute, Outlet } from "@tanstack/react-router"
import { CreateIssueDialog } from "@/features/issues"
import { parseOrganizationId } from "@/features/organizations"
import {
  ProjectDetailErrorState,
  ProjectDetailsLayout,
  parseProjectId,
} from "@/features/projects"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId_/projects/$projectId"
)({
  component: ProjectDetailsRouteLayout,
})

function ProjectDetailsRouteLayout() {
  const { organizationId, projectId } = Route.useParams()
  const parsedOrgId = parseOrganizationId(organizationId)
  const parsedProjectId = parseProjectId(projectId)

  if (parsedOrgId === null || parsedProjectId === null) {
    return (
      <ProjectDetailErrorState organizationId={parsedOrgId} kind="not_found" />
    )
  }

  return (
    <ProjectDetailsLayout
      organizationId={parsedOrgId}
      projectId={parsedProjectId}
      renderPrimaryAction={({ compact }) => (
        <CreateIssueDialog
          organizationId={parsedOrgId}
          projectId={parsedProjectId}
          compact={compact}
          fullWidth={!compact}
          requireCreatePermission
        />
      )}
    >
      <Outlet />
    </ProjectDetailsLayout>
  )
}
