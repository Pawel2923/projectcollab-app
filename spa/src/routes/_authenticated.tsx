import { createFileRoute } from "@tanstack/react-router"
import { AuthenticatedLayout, requireAuth } from "@/features/authentication"

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ context, location }) => {
    return requireAuth({
      queryClient: context.queryClient,
      location,
    })
  },
  component: AuthenticatedLayout,
})
