import * as React from "react"
import { Link } from "@tanstack/react-router"
import { EllipsisVertical, Trash2, UserPlus, Users } from "lucide-react"
import { useUserContext } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui"
import type { OrganizationMember } from "../../domain/models/organization"
import { canManageOrganization } from "../../domain/services/organization-permissions"
import { DeleteOrganizationDialog } from "./DeleteOrganizationDialog"
import { InviteOrganizationMemberDialog } from "./InviteOrganizationMemberDialog"

export interface OrganizationCardMenuProps {
  readonly organizationId: number
  readonly organizationName: string
  readonly existingMembers: readonly OrganizationMember[]
  readonly onMemberInvited?: (userDisplayName: string) => void
  readonly onOrganizationDeleted?: () => void
}

export function OrganizationCardMenu({
  organizationId,
  organizationName,
  existingMembers,
  onMemberInvited,
  onOrganizationDeleted,
}: OrganizationCardMenuProps) {
  const userContext = useUserContext()
  const [inviteDialogOpen, setInviteDialogOpen] = React.useState(false)
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false)

  const canManage = canManageOrganization(existingMembers, userContext?.user)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="circular"
              size="icon"
              className="h-8 w-8 hover:bg-hover"
              aria-label={m.organizations_menu_aria_label({
                name: organizationName,
              })}
            >
              <EllipsisVertical className="h-4 w-4" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-max min-w-44">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => setInviteDialogOpen(true)}>
              <UserPlus className="h-4 w-4" />
              <span>{m.organizations_menu_invite_member()}</span>
            </DropdownMenuItem>
            {canManage && (
              <>
                <DropdownMenuItem
                  render={
                    <Link
                      to="/organizations/$organizationId/members"
                      params={{ organizationId: String(organizationId) }}
                    />
                  }
                >
                  <Users className="h-4 w-4" />
                  <span>{m.organizations_menu_manage_members()}</span>
                </DropdownMenuItem>
                <DropdownMenuItem
                  variant="destructive"
                  className="text-destructive! focus:text-destructive!"
                  onClick={() => setDeleteDialogOpen(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  <span>{m.organizations_menu_delete()}</span>
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <InviteOrganizationMemberDialog
        open={inviteDialogOpen}
        onOpenChange={setInviteDialogOpen}
        organizationId={organizationId}
        existingMembers={existingMembers}
        onInvited={onMemberInvited}
      />

      {canManage && (
        <DeleteOrganizationDialog
          organizationId={organizationId}
          open={deleteDialogOpen}
          onOpenChange={setDeleteDialogOpen}
          onDeleted={onOrganizationDeleted}
        />
      )}
    </>
  )
}
