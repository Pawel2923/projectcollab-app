import * as React from "react"
import { Link, useRouter } from "@tanstack/react-router"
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

export interface RouteErrorViewProps {
  readonly error: unknown
  readonly reset?: () => void
}

export function RouteErrorView({ error, reset }: RouteErrorViewProps) {
  const router = useRouter()

  React.useEffect(() => {
    if (import.meta.env.DEV) {
      console.error("Route error:", error)
    }
  }, [error])

  const handleRetry = () => {
    reset?.()
    void router.invalidate()
  }

  return (
    <main className="flex min-h-[70vh] items-center justify-center p-4 text-foreground">
      <Card className="w-full max-w-md" role="alert">
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
            <AlertTriangleIcon className="size-5" aria-hidden="true" />
          </div>
          <CardTitle>{m.error_boundary_title()}</CardTitle>
          <CardDescription>{m.error_boundary_description()}</CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            onClick={handleRetry}
            className="w-full sm:w-auto"
          >
            <RotateCwIcon className="mr-2 size-4" aria-hidden="true" />
            {m.error_boundary_try_again()}
          </Button>
          <Button
            variant="outline"
            render={<Link to="/" />}
            className="w-full sm:w-auto"
          >
            <HomeIcon className="mr-2 size-4" aria-hidden="true" />
            {m.error_boundary_go_home()}
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}
