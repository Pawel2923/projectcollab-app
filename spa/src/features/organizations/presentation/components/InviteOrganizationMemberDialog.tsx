import { m } from "@/paraglide/messages"
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui"
import { ActiveInvitationsList } from "./ActiveInvitationsList"
import { CreateInvitationForm } from "./CreateInvitationForm"

export interface InviteOrganizationMemberDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly organizationId: number
}

export function InviteOrganizationMemberDialog({
  open,
  onOpenChange,
  organizationId,
}: InviteOrganizationMemberDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" closeLabel={m.common_close()}>
        <DialogHeader>
          <DialogTitle>{m.organizations_invite_title()}</DialogTitle>
          <DialogDescription>
            {m.organizations_invite_description()}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <CreateInvitationForm organizationId={organizationId} />
          <ActiveInvitationsList
            organizationId={organizationId}
            enabled={open}
          />
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {m.organizations_invite_close()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
