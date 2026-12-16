import { createFileRoute } from "@tanstack/react-router"
import {
  OrganizationDetailErrorState,
  parseOrganizationId,
} from "@/features/organizations"
import {
  OrganizationProjectsView,
  normalizeProjectsPage,
} from "@/features/projects"

export interface OrganizationProjectsSearchParams {
  readonly page?: number
}

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId/projects"
)({
  validateSearch: (
    search: Record<string, unknown>
  ): OrganizationProjectsSearchParams => {
    const normalized = normalizeProjectsPage(search.page)
    return normalized > 1 ? { page: normalized } : {}
  },
  component: OrganizationProjectsRoute,
})

function OrganizationProjectsRoute() {
  const { organizationId } = Route.useParams()
  const { page = 1 } = Route.useSearch()
  const navigate = Route.useNavigate()

  const parsedOrgId = parseOrganizationId(organizationId)
  if (parsedOrgId === null) {
    return <OrganizationDetailErrorState kind="not_found" />
  }

  const handlePageChange = (nextPage: number) => {
    const normalized = normalizeProjectsPage(nextPage)
    void navigate({
      search: normalized > 1 ? { page: normalized } : {},
    })
  }

  return (
    <OrganizationProjectsView
      organizationId={parsedOrgId}
      page={page}
      onPageChange={handlePageChange}
    />
  )
}
