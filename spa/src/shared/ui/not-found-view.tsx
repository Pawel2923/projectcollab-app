import { Link } from "@tanstack/react-router"
import { FileQuestionIcon, HomeIcon } from "lucide-react"
import { m } from "@/paraglide/messages"
import { Button } from "./button"
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./card"

export function NotFoundView() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center p-4 text-foreground">
      <Card className="w-full max-w-md text-center">
        <CardHeader className="items-center">
          <div className="mb-2 flex size-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            <FileQuestionIcon className="size-6" aria-hidden="true" />
          </div>
          <p className="font-mono text-sm font-semibold text-muted-foreground">
            404
          </p>
          <CardTitle>{m.not_found_title()}</CardTitle>
          <CardDescription>{m.not_found_description()}</CardDescription>
        </CardHeader>
        <CardFooter className="justify-center">
          <Button render={<Link to="/" />}>
            <HomeIcon className="mr-2 size-4" aria-hidden="true" />
            {m.error_boundary_go_home()}
          </Button>
        </CardFooter>
      </Card>
    </main>
  )
}
