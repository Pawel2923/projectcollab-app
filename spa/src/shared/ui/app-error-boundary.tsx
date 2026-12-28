import * as React from "react"
import { AlertTriangleIcon, HomeIcon, RotateCwIcon } from "lucide-react"
import { m } from "@/paraglide/messages"
import { Button } from "./button"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./card"

export interface AppErrorBoundaryProps {
  readonly children: React.ReactNode
}

interface AppErrorBoundaryState {
  readonly hasError: boolean
}

function safeMessage(getter: () => string, fallback: string): string {
  try {
    return getter()
  } catch {
    return fallback
  }
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  public override state: AppErrorBoundaryState = { hasError: false }

  public static getDerivedStateFromError(_error: Error): AppErrorBoundaryState {
    void _error
    return { hasError: true }
  }

  public override componentDidCatch(
    error: Error,
    errorInfo: React.ErrorInfo
  ): void {
    if (import.meta.env.DEV) {
      console.error("Unhandled application error:", error, errorInfo)
    }
  }

  private readonly handleReload = () => {
    if (typeof window !== "undefined") {
      window.location.reload()
    }
  }

  public override render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children
    }

    const title = safeMessage(
      () => m.error_boundary_title(),
      "Something went wrong"
    )
    const description = safeMessage(
      () => m.error_boundary_description(),
      "An unexpected error occurred while rendering this page."
    )
    const reloadLabel = safeMessage(
      () => m.error_boundary_reload(),
      "Reload page"
    )
    const homeLabel = safeMessage(
      () => m.error_boundary_go_home(),
      "Go to home"
    )

    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-4 text-foreground">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
              <AlertTriangleIcon className="size-5" aria-hidden="true" />
            </div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardFooter className="flex flex-col gap-2 sm:flex-row">
            <Button
              type="button"
              onClick={this.handleReload}
              className="w-full sm:w-auto"
            >
              <RotateCwIcon className="mr-2 size-4" aria-hidden="true" />
              {reloadLabel}
            </Button>
            <Button
              variant="outline"
              render={<a href="/" />}
              className="w-full sm:w-auto"
            >
              <HomeIcon className="mr-2 size-4" aria-hidden="true" />
              {homeLabel}
            </Button>
          </CardFooter>
        </Card>
      </main>
    )
  }
}
