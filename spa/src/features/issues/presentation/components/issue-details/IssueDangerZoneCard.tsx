import * as React from "react"
import { Trash2Icon } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui"
import { ArchiveIssueDialog } from "./ArchiveIssueDialog"

export interface IssueDangerZoneCardProps {
  readonly projectId: number
  readonly issueId: number
  readonly issueKey: string
  readonly onArchived: () => void
}

export function IssueDangerZoneCard({
  projectId,
  issueId,
  issueKey,
  onArchived,
}: IssueDangerZoneCardProps) {
  const [dialogOpen, setDialogOpen] = React.useState(false)

  return (
    <>
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle className="text-xl text-destructive">
            {m.issue_danger_zone_title()}
          </CardTitle>
          <CardDescription>
            {m.issue_danger_zone_delete_description()}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            type="button"
            variant="destructive"
            onClick={() => setDialogOpen(true)}
          >
            <Trash2Icon className="size-4" aria-hidden="true" />
            <span>{m.issue_danger_zone_delete_button()}</span>
          </Button>
        </CardContent>
      </Card>

      <ArchiveIssueDialog
        projectId={projectId}
        issueId={issueId}
        issueKey={issueKey}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onArchived={onArchived}
      />
    </>
  )
}
