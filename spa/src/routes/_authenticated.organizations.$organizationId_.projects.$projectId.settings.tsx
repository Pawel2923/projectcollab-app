import { createFileRoute } from "@tanstack/react-router"
import {
  ProjectDetailErrorState,
  ProjectSettingsView,
  parseProjectId,
} from "@/features/projects"
import { parseOrganizationId } from "@/features/organizations"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId_/projects/$projectId/settings"
)({
  component: ProjectSettingsRoute,
})

function ProjectSettingsRoute() {
  const { organizationId, projectId } = Route.useParams()
  const parsedOrganizationId = parseOrganizationId(organizationId)
  const parsedProjectId = parseProjectId(projectId)

  if (parsedOrganizationId === null || parsedProjectId === null) {
    return (
      <ProjectDetailErrorState
        organizationId={parsedOrganizationId}
        kind="not_found"
      />
    )
  }

  return (
    <ProjectSettingsView
      organizationId={parsedOrganizationId}
      projectId={parsedProjectId}
    />
  )
}
