import { AlertTriangle, Loader2, RefreshCw } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
} from "@/shared/ui"

export interface ProjectsErrorStateProps {
  readonly onRetry: () => void
  readonly isRetrying?: boolean
}

export function ProjectsErrorState({
  onRetry,
  isRetrying = false,
}: ProjectsErrorStateProps) {
  return (
    <Card className="mx-auto max-w-lg text-center" role="alert">
      <CardHeader>
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold tracking-tight">
          {m.projects_load_error_title()}
        </h2>
        <CardDescription>{m.projects_load_error_description()}</CardDescription>
      </CardHeader>
      <CardContent />
      <CardFooter className="flex justify-center">
        <Button type="button" onClick={onRetry} disabled={isRetrying}>
          {isRetrying ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{m.projects_retry_button()}</span>
        </Button>
      </CardFooter>
    </Card>
  )
}
