import { Link } from "@tanstack/react-router"
import { AlertCircleIcon, ShieldAlertIcon } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui"

export interface IssueDetailErrorStateProps {
  readonly organizationId: number | null
  readonly projectId: number | null
  readonly kind: "not_found" | "forbidden" | "unexpected"
  readonly onRetry?: () => void
}

export function IssueDetailErrorState({
  organizationId,
  projectId,
  kind,
  onRetry,
}: IssueDetailErrorStateProps) {
  const title =
    kind === "not_found"
      ? m.issue_detail_not_found_title()
      : kind === "forbidden"
        ? m.issue_detail_forbidden_title()
        : m.issue_detail_error_title()

  const description =
    kind === "not_found"
      ? m.issue_detail_not_found_description()
      : kind === "forbidden"
        ? m.issue_detail_forbidden_description()
        : m.issue_detail_error_description()

  return (
    <div className="mx-auto max-w-xl py-12">
      <Card>
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            {kind === "forbidden" ? (
              <ShieldAlertIcon className="size-6" aria-hidden="true" />
            ) : (
              <AlertCircleIcon className="size-6" aria-hidden="true" />
            )}
          </div>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap justify-center gap-3">
          {kind === "unexpected" && onRetry && (
            <Button type="button" onClick={onRetry}>
              {m.issue_detail_retry()}
            </Button>
          )}
          {organizationId !== null && projectId !== null && (
            <Button
              variant="outline"
              render={
                <Link
                  to="/organizations/$organizationId/projects/$projectId/table"
                  params={{
                    organizationId: String(organizationId),
                    projectId: String(projectId),
                  }}
                />
              }
            >
              {m.issue_detail_back_to_board()}
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
