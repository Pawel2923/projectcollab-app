import { createFileRoute } from "@tanstack/react-router"
import { AccountSettingsView } from "@/features/account"

export const Route = createFileRoute("/_authenticated/account")({
  component: AccountSettingsView,
})
