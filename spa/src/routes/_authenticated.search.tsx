import * as React from "react"
import { createFileRoute } from "@tanstack/react-router"
import { SearchResultsView, normalizeSearchQuery } from "@/features/search"

export interface GlobalSearchRouteParams {
  readonly q?: string
}

export const Route = createFileRoute("/_authenticated/search")({
  validateSearch: (
    search: Record<string, unknown>
  ): GlobalSearchRouteParams => {
    const normalized = normalizeSearchQuery(search.q)
    return normalized ? { q: normalized } : {}
  },
  component: SearchRouteComponent,
})

function SearchRouteComponent() {
  const { q = "" } = Route.useSearch()
  const navigate = Route.useNavigate()

  const handleQuerySubmit = React.useCallback(
    (nextQuery: string) => {
      const normalized = normalizeSearchQuery(nextQuery)
      void navigate({
        search: normalized ? { q: normalized } : {},
        replace: true,
      })
    },
    [navigate]
  )

  return <SearchResultsView query={q} onQuerySubmit={handleQuerySubmit} />
}
