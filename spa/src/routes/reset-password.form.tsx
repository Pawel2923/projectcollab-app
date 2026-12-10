import { createFileRoute } from "@tanstack/react-router"
import { ResetPasswordView } from "@/features/authentication"

interface ResetPasswordSearchParams {
  token?: string
}

export const Route = createFileRoute("/reset-password/form")({
  validateSearch: (
    search: Record<string, unknown>
  ): ResetPasswordSearchParams => ({
    token: typeof search.token === "string" ? search.token : undefined,
  }),
  component: ResetPasswordRouteComponent,
})

function ResetPasswordRouteComponent() {
  const { token } = Route.useSearch()
  return <ResetPasswordView token={token ?? ""} />
}
