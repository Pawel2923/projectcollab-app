import { createFileRoute } from "@tanstack/react-router"
import { PasswordResetSentView } from "@/features/authentication"

export const Route = createFileRoute("/reset-password/sent")({
  component: PasswordResetSentView,
})
