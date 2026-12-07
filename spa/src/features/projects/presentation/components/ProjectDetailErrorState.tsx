import { Link } from "@tanstack/react-router"
import {
  AlertTriangle,
  ArrowLeft,
  FolderKanban,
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
import type { ProjectErrorKind } from "../../domain/errors/project-error"

export interface ProjectDetailErrorStateProps {
  readonly organizationId?: number | null
  readonly kind?: ProjectErrorKind
  readonly onRetry?: () => void
  readonly isRetrying?: boolean
}

export function ProjectDetailErrorState({
  organizationId,
  kind = "unexpected_error",
  onRetry,
  isRetrying = false,
}: ProjectDetailErrorStateProps) {
  const isNotFound = kind === "not_found"
  const isForbidden = kind === "forbidden"

  const Icon = isNotFound
    ? FolderKanban
    : isForbidden
      ? ShieldAlert
      : AlertTriangle

  const title = isNotFound
    ? m.project_detail_not_found_title()
    : isForbidden
      ? m.project_detail_forbidden_title()
      : m.project_detail_load_error_title()

  const description = isNotFound
    ? m.project_detail_not_found_description()
    : isForbidden
      ? m.project_detail_forbidden_description()
      : m.project_detail_load_error_description()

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
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{m.projects_retry_button()}</span>
            </Button>
          )}
          {typeof organizationId === "number" ? (
            <Button
              variant={showRetry ? "outline" : "default"}
              render={
                <Link
                  to="/organizations/$organizationId/projects"
                  params={{ organizationId: String(organizationId) }}
                />
              }
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{m.project_detail_back_to_projects()}</span>
            </Button>
          ) : (
            <Button
              variant={showRetry ? "outline" : "default"}
              render={<Link to="/organizations" />}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{m.org_detail_back_to_organizations()}</span>
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  )
}
