import { Link } from "@tanstack/react-router"
import { EllipsisVertical, Settings, UserPlus } from "lucide-react"
import type { OrganizationMember } from "@/features/organizations"
import { m } from "@/paraglide/messages"
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui"
import type { ProjectMember } from "../../domain/models/project"
import { InviteProjectMemberDialog } from "./InviteProjectMemberDialog"

export interface ProjectCardMenuProps {
  readonly organizationId: number
  readonly projectId: number
  readonly projectName: string
  readonly existingMembers: readonly ProjectMember[]
  readonly organizationMembers: readonly OrganizationMember[]
  readonly isLoadingCandidates?: boolean
  readonly candidatesError?: boolean
  readonly onRetryCandidates?: () => void
  readonly inviteDialogOpen: boolean
  readonly onInviteDialogOpenChange: (open: boolean) => void
}

export function ProjectCardMenu({
  organizationId,
  projectId,
  projectName,
  existingMembers,
  organizationMembers,
  isLoadingCandidates = false,
  candidatesError = false,
  onRetryCandidates,
  inviteDialogOpen,
  onInviteDialogOpenChange,
}: ProjectCardMenuProps) {
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="circular"
              size="icon"
              className="h-8 w-8 hover:bg-hover"
              aria-label={m.projects_menu_aria_label({ name: projectName })}
            >
              <EllipsisVertical className="h-4 w-4" aria-hidden="true" />
            </Button>
          }
        />
        <DropdownMenuContent align="end" className="w-max min-w-44">
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => onInviteDialogOpenChange(true)}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>{m.projects_menu_invite_member()}</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              render={
                <Link
                  to="/organizations/$organizationId/projects/$projectId/settings"
                  params={{
                    organizationId: String(organizationId),
                    projectId: String(projectId),
                  }}
                />
              }
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>{m.projects_menu_settings()}</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <InviteProjectMemberDialog
        open={inviteDialogOpen}
        onOpenChange={onInviteDialogOpenChange}
        organizationId={organizationId}
        projectId={projectId}
        existingMembers={existingMembers}
        organizationMembers={organizationMembers}
        isLoadingCandidates={isLoadingCandidates}
        candidatesError={candidatesError}
        onRetryCandidates={onRetryCandidates}
      />
    </>
  )
}
