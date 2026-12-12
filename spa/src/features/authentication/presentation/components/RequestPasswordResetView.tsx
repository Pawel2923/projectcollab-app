import { Link } from "@tanstack/react-router"
import { KeyRound } from "lucide-react"
import { ProjectCollabLogotype } from "@/assets/img/ProjectCollabLogotype"
import { m } from "@/paraglide/messages"
import {
  BackButton,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui"
import { RequestPasswordResetForm } from "./RequestPasswordResetForm"

export function RequestPasswordResetView() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <BackButton
        href="/signin"
        label={m.auth_reset_password_back_to_signin()}
      />
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Link
          to="/"
          className="flex items-center gap-2 self-center font-medium"
          aria-label={m.landing_nav_logotype_aria_label()}
        >
          <ProjectCollabLogotype />
        </Link>
        <Card className="w-full">
          <CardHeader className="flex flex-col items-center gap-3 text-center">
            <div className="rounded-full bg-primary/10 p-3 text-primary">
              <KeyRound className="size-8" aria-hidden="true" />
            </div>
            <CardTitle className="text-xl">
              <h1>{m.auth_reset_password_title()}</h1>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-center text-sm text-muted-foreground">
            <p>{m.auth_reset_password_request_description()}</p>
            <p>{m.auth_reset_password_request_spam_description()}</p>
          </CardContent>
          <CardFooter className="flex flex-col items-stretch gap-4">
            <RequestPasswordResetForm />
            <Link
              to="/signin"
              className="text-center text-sm font-medium text-dark-primary underline underline-offset-4 transition-colors hover:text-primary dark:text-primary dark:hover:text-primary/80"
            >
              {m.auth_reset_password_back_to_signin()}
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
