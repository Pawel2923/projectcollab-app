import { createFileRoute } from "@tanstack/react-router"
import { CookiePolicyView, sanitizePolicyReferer } from "@/features/policy"

interface PolicySearchParams {
  referer?: string
}

export const Route = createFileRoute("/policy/cookies")({
  validateSearch: (search: Record<string, unknown>): PolicySearchParams => {
    return {
      referer:
        typeof search.referer === "string"
          ? sanitizePolicyReferer(search.referer)
          : undefined,
    }
  },
  component: CookiePolicyRouteComponent,
})

function CookiePolicyRouteComponent() {
  const { referer } = Route.useSearch()
  return <CookiePolicyView referer={referer} />
}
