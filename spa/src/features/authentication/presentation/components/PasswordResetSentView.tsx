import { Link } from "@tanstack/react-router"
import { MailCheck } from "lucide-react"
import { ProjectCollabLogotype } from "@/assets/img/ProjectCollabLogotype"
import { m } from "@/paraglide/messages"
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/shared/ui"

export function PasswordResetSentView() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <div className="flex w-full max-w-lg flex-col gap-6">
        <Link
          to="/"
          className="flex items-center gap-2 self-center font-medium"
          aria-label={m.landing_nav_logotype_aria_label()}
        >
          <ProjectCollabLogotype />
        </Link>
        <Card>
          <CardHeader className="flex flex-col items-center gap-3 text-center">
            <div className="rounded-full bg-primary/10 p-3 text-primary">
              <MailCheck className="size-8" aria-hidden="true" />
            </div>
            <CardTitle className="text-xl">
              <h1>{m.auth_reset_password_sent_title()}</h1>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-center text-sm text-muted-foreground">
            <p>{m.auth_reset_password_sent_description()}</p>
          </CardContent>
          <CardFooter className="flex flex-col gap-3">
            <Button className="w-full" render={<Link to="/signin" />}>
              {m.auth_reset_password_sent_back_button()}
            </Button>
            <Link
              to="/reset-password"
              className="text-sm font-medium text-dark-primary underline underline-offset-4 transition-colors hover:text-primary dark:text-primary dark:hover:text-primary/80"
            >
              {m.auth_reset_password_request_new_link()}
            </Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
