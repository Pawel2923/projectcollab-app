import { createFileRoute } from "@tanstack/react-router"
import { AccessibilityStatementView } from "@/features/policy"

interface PolicySearchParams {
  referer?: string
}

export const Route = createFileRoute("/policy/accessibility")({
  validateSearch: (search: Record<string, unknown>): PolicySearchParams => {
    return {
      referer: typeof search.referer === "string" ? search.referer : undefined,
    }
  },
  component: AccessibilityStatementRouteComponent,
})

function AccessibilityStatementRouteComponent() {
  const { referer } = Route.useSearch()
  return <AccessibilityStatementView referer={referer} />
}
