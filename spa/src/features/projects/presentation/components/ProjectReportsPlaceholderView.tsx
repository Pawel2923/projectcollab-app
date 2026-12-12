import { FileText } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui"

export function ProjectReportsPlaceholderView() {
  return (
    <Card className="mx-auto max-w-xl text-center">
      <CardHeader>
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <FileText className="h-6 w-6" aria-hidden="true" />
        </div>
        <CardTitle>{m.project_reports_placeholder_title()}</CardTitle>
        <CardDescription>
          {m.project_reports_placeholder_description()}
        </CardDescription>
      </CardHeader>
      <CardContent />
    </Card>
  )
}
