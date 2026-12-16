import { createFileRoute } from "@tanstack/react-router"
import {
  OrganizationsView,
  normalizeOrganizationsPage,
} from "@/features/organizations"

export interface OrganizationsSearchParams {
  readonly page?: number
}

export const Route = createFileRoute("/_authenticated/organizations/")({
  validateSearch: (
    search: Record<string, unknown>
  ): OrganizationsSearchParams => {
    const normalized = normalizeOrganizationsPage(search.page)
    return normalized > 1 ? { page: normalized } : {}
  },
  component: OrganizationsRoute,
})

function OrganizationsRoute() {
  const { page = 1 } = Route.useSearch()
  const navigate = Route.useNavigate()

  const handlePageChange = (nextPage: number) => {
    const normalized = normalizeOrganizationsPage(nextPage)
    void navigate({
      search: normalized > 1 ? { page: normalized } : {},
    })
  }

  return <OrganizationsView page={page} onPageChange={handlePageChange} />
}
