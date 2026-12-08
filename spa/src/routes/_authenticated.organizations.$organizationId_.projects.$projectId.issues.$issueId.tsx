import { createFileRoute } from "@tanstack/react-router"
import {
  IssueDetailErrorState,
  IssueDetailsView,
  type IssueDetailSource,
} from "@/features/issues"
import { parseOrganizationId } from "@/features/organizations"
import { parseProjectId } from "@/features/projects"

function parseIssueId(raw: string): number | null {
  if (!/^\d+$/.test(raw)) {
    return null
  }
  const parsed = Number.parseInt(raw, 10)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
}

function parseIssueDetailSource(raw: unknown): IssueDetailSource | undefined {
  if (raw === "board" || raw === "list" || raw === "sprints") {
    return raw
  }
  return undefined
}

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId_/projects/$projectId/issues/$issueId"
)({
  validateSearch: (
    search: Record<string, unknown>
  ): { from?: IssueDetailSource } => {
    const from = parseIssueDetailSource(search.from)
    return from ? { from } : {}
  },
  component: ProjectIssueDetailsRoute,
})

function ProjectIssueDetailsRoute() {
  const { organizationId, projectId, issueId } = Route.useParams()
  const { from } = Route.useSearch()
  const parsedOrgId = parseOrganizationId(organizationId)
  const parsedProjectId = parseProjectId(projectId)
  const parsedIssueId = parseIssueId(issueId)

  if (
    parsedOrgId === null ||
    parsedProjectId === null ||
    parsedIssueId === null
  ) {
    return (
      <IssueDetailErrorState
        organizationId={parsedOrgId}
        projectId={parsedProjectId}
        kind="not_found"
      />
    )
  }

  return (
    <IssueDetailsView
      organizationId={parsedOrgId}
      projectId={parsedProjectId}
      issueId={parsedIssueId}
      from={from}
    />
  )
}
