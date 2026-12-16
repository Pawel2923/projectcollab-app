import { Link } from "@tanstack/react-router"
import { AlertTriangle } from "lucide-react"
import { m } from "@/paraglide/messages"
import { Button } from "@/shared/ui"

export interface OrganizationsErrorStateProps {
  readonly onRetry: () => void
  readonly isRetrying?: boolean
}

export function OrganizationsErrorState({
  onRetry,
  isRetrying = false,
}: OrganizationsErrorStateProps) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border bg-card p-8 text-center text-card-foreground"
    >
      <div className="mb-4 rounded-full bg-destructive/10 p-4">
        <AlertTriangle className="h-8 w-8 text-destructive" />
      </div>
      <div className="max-w-md space-y-2">
        <h2 className="text-xl font-bold tracking-tight">
          {m.organizations_load_error_title()}
        </h2>
        <p className="text-sm text-muted-foreground">
          {m.organizations_load_error_description()}
        </p>
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={onRetry} disabled={isRetrying}>
          {m.organizations_retry_button()}
        </Button>
        <Button variant="outline" render={<Link to="/" />}>
          {m.organizations_back_home_button()}
        </Button>
      </div>
    </div>
  )
}
