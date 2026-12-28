import { createFileRoute } from "@tanstack/react-router"
import { sanitizePolicyReferer, TermsPolicyView } from "@/features/policy"

interface PolicySearchParams {
  referer?: string
}

export const Route = createFileRoute("/policy/terms")({
  validateSearch: (search: Record<string, unknown>): PolicySearchParams => {
    return {
      referer:
        typeof search.referer === "string"
          ? sanitizePolicyReferer(search.referer)
          : undefined,
    }
  },
  component: TermsPolicyRouteComponent,
})

function TermsPolicyRouteComponent() {
  const { referer } = Route.useSearch()
  return <TermsPolicyView referer={referer} />
}
