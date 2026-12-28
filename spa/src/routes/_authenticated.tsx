import { createFileRoute } from "@tanstack/react-router"
import { AuthenticatedLayout, requireAuth } from "@/features/authentication"
import { GlobalSearchTrigger } from "@/features/search"

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context, location }) => {
    return requireAuth({
      queryClient: context.queryClient,
      location,
    })
  },
  component: AuthenticatedRouteLayout,
})

function AuthenticatedRouteLayout() {
  return <AuthenticatedLayout searchSlot={<GlobalSearchTrigger />} />
}
