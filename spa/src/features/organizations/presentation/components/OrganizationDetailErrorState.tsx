import { Link } from "@tanstack/react-router"
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Loader2,
  RefreshCw,
  ShieldAlert,
} from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/shared/ui"
import type { OrganizationErrorKind } from "../../domain/errors/organization-error"

export interface OrganizationDetailErrorStateProps {
  readonly kind?: OrganizationErrorKind
  readonly onRetry?: () => void
  readonly isRetrying?: boolean
}

export function OrganizationDetailErrorState({
  kind = "unexpected_error",
  onRetry,
  isRetrying = false,
}: OrganizationDetailErrorStateProps) {
  const isNotFound = kind === "not_found"
  const isForbidden = kind === "forbidden"

  const Icon = isNotFound
    ? Building2
    : isForbidden
      ? ShieldAlert
      : AlertTriangle

  const title = isNotFound
    ? m.org_detail_not_found_title()
    : isForbidden
      ? m.org_detail_forbidden_title()
      : m.org_detail_load_error_title()

  const description = isNotFound
    ? m.org_detail_not_found_description()
    : isForbidden
      ? m.org_detail_forbidden_description()
      : m.org_detail_load_error_description()

  const showRetry = !isNotFound && !isForbidden && Boolean(onRetry)

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-4">
      <Card className="w-full max-w-lg text-center" role="alert">
        <CardHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">{title}</h1>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent />
        <CardFooter className="flex flex-wrap justify-center gap-2">
          {showRetry && onRetry && (
            <Button type="button" onClick={onRetry} disabled={isRetrying}>
              {isRetrying ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
              <span>{m.organizations_retry_button()}</span>
            </Button>
          )}
          <Button
            variant={showRetry ? "outline" : "default"}
            render={<Link to="/organizations" />}
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{m.org_detail_back_to_organizations()}</span>
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
