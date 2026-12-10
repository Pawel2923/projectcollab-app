import { createFileRoute } from "@tanstack/react-router"
import { RequestPasswordResetView } from "@/features/authentication"

export const Route = createFileRoute("/reset-password/")({
  component: RequestPasswordResetView,
})
