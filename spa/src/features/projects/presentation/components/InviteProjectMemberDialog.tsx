import * as React from "react"
import { Check, Loader2, RefreshCw, Search, UserPlus } from "lucide-react"
import {
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import type { OrganizationMember } from "@/features/organizations"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  AppAvatar,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui"
import type { InviteProjectMemberError } from "../../domain/errors/project-error"
import {
  DEFAULT_INVITE_PROJECT_ROLE,
  PROJECT_ASSIGNABLE_ROLES,
  type ProjectAssignableRole,
  type ProjectMember,
  type ProjectMemberCandidate,
} from "../../domain/models/project"
import { filterInvitableProjectCandidates } from "../../domain/services/project-permissions"
import { useInviteProjectMemberMutation } from "../hooks/use-projects"
import { formatProjectRoleLabel } from "../project-role-labels"
import { getProjectRoleTip } from "../project-role-tips"

export interface InviteProjectMemberDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly organizationId: number
  readonly projectId: number
  readonly existingMembers: readonly ProjectMember[]
  readonly organizationMembers: readonly OrganizationMember[]
  readonly isLoadingCandidates?: boolean
  readonly candidatesError?: boolean
  readonly onRetryCandidates?: () => void
  readonly onInvited?: (member: ProjectMember) => void
}

function getInviteErrorMessage(error: InviteProjectMemberError): string {
  switch (error.kind) {
    case "member_already_in_project":
      return m.project_invite_already_member()
    case "forbidden":
      return m.project_invite_forbidden()
    case "too_many_requests":
      return m.project_invite_too_many_requests()
    default:
      return m.project_invite_error()
  }
}

function toProjectMemberCandidates(
  organizationMembers: readonly OrganizationMember[]
): readonly ProjectMemberCandidate[] {
  return organizationMembers.map((entry) => ({
    userId: entry.member.id,
    email: entry.member.email,
    username: entry.member.username,
    isBlocked: entry.isBlocked,
    imageUrl: entry.member.imageUrl ?? null,
  }))
}

export function InviteProjectMemberDialog({
  open,
  onOpenChange,
  organizationId,
  projectId,
  existingMembers,
  organizationMembers,
  isLoadingCandidates = false,
  candidatesError = false,
  onRetryCandidates,
  onInvited,
}: InviteProjectMemberDialogProps) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedUserId, setSelectedUserId] = React.useState<number | null>(
    null
  )
  const [selectedRole, setSelectedRole] = React.useState<ProjectAssignableRole>(
    DEFAULT_INVITE_PROJECT_ROLE
  )
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const inviteMutation = useInviteProjectMemberMutation()
  const roleSelectId = React.useId()
  const selectedRoleTip = getProjectRoleTip(selectedRole)

  const allCandidates = React.useMemo(
    () => toProjectMemberCandidates(organizationMembers),
    [organizationMembers]
  )

  const availableCandidates = React.useMemo(
    () => filterInvitableProjectCandidates(allCandidates, existingMembers),
    [allCandidates, existingMembers]
  )

  const filteredCandidates = React.useMemo(
    () =>
      filterInvitableProjectCandidates(
        allCandidates,
        existingMembers,
        searchQuery
      ),
    [allCandidates, existingMembers, searchQuery]
  )

  const selectedCandidate = React.useMemo(
    () =>
      availableCandidates.find(
        (candidate) => candidate.userId === selectedUserId
      ) ?? null,
    [availableCandidates, selectedUserId]
  )

  const resetForm = () => {
    setSearchQuery("")
    setSelectedUserId(null)
    setSelectedRole(DEFAULT_INVITE_PROJECT_ROLE)
    setErrorMessage(null)
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (inviteMutation.isPending) {
      return
    }
    if (!nextOpen) {
      resetForm()
    }
    onOpenChange(nextOpen)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selectedCandidate || inviteMutation.isPending) {
      return
    }

    setErrorMessage(null)
    try {
      const result = await inviteMutation.mutateAsync({
        organizationId,
        projectId,
        userId: selectedCandidate.userId,
        role: selectedRole,
      })

      if (result.ok) {
        resetForm()
        onOpenChange(false)
        onInvited?.(result.value)
        return
      }

      setErrorMessage(getInviteErrorMessage(result.error))
    } catch {
      setErrorMessage(m.project_invite_error())
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{m.project_invite_dialog_title()}</DialogTitle>
          <DialogDescription>
            {m.project_invite_dialog_description()}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(event) => {
            void handleSubmit(event)
          }}
          className="space-y-4"
        >
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              autoComplete="off"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={m.project_invite_search_placeholder()}
              className="pl-9"
              disabled={isLoadingCandidates || inviteMutation.isPending}
            />
          </div>

          <div className="max-h-60 space-y-1 overflow-y-auto rounded-lg border border-border p-1.5">
            {isLoadingCandidates ? (
              <div
                className="flex items-center justify-center py-8"
                aria-busy="true"
              >
                <Loader2
                  className="size-5 animate-spin text-muted-foreground"
                  aria-hidden="true"
                />
              </div>
            ) : candidatesError ? (
              <div className="space-y-3 px-3 py-6 text-center">
                <p role="alert" className="text-sm text-destructive">
                  {m.project_invite_candidates_load_error()}
                </p>
                {onRetryCandidates && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={onRetryCandidates}
                  >
                    <RefreshCw className="size-4" aria-hidden="true" />
                    <span>{m.projects_retry_button()}</span>
                  </Button>
                )}
              </div>
            ) : filteredCandidates.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                {availableCandidates.length === 0
                  ? m.project_invite_all_members_added()
                  : m.project_invite_no_matches()}
              </p>
            ) : (
              filteredCandidates.map((candidate) => {
                const isSelected = selectedUserId === candidate.userId
                const displayName = getUserDisplayName(candidate)
                return (
                  <button
                    key={candidate.userId}
                    type="button"
                    disabled={inviteMutation.isPending}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedUserId(candidate.userId)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted",
                      isSelected && "bg-primary/10 text-foreground"
                    )}
                  >
                    <AppAvatar
                      initials={generateUserInitials(candidate)}
                      src={candidate.imageUrl ?? null}
                      size="small"
                      ariaLabel={displayName}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{displayName}</p>
                      {candidate.username && (
                        <p className="truncate text-xs text-muted-foreground">
                          {candidate.email}
                        </p>
                      )}
                    </div>
                    {isSelected && (
                      <Check
                        className="size-4 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                )
              })
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor={roleSelectId}>
              {m.project_invite_role_label()}
            </Label>
            <Select<ProjectAssignableRole>
              value={selectedRole}
              onValueChange={(value) => {
                if (value) {
                  setSelectedRole(value)
                }
              }}
              disabled={inviteMutation.isPending}
            >
              <SelectTrigger id={roleSelectId} className="w-full">
                <SelectValue placeholder={m.project_invite_role_placeholder()}>
                  {formatProjectRoleLabel(selectedRole)}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PROJECT_ASSIGNABLE_ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {formatProjectRoleLabel(role)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selectedRoleTip && (
              <div className="space-y-1.5 rounded-lg border border-border bg-muted/40 p-3 text-xs">
                <p className="font-medium text-foreground">
                  {m.role_tips_permissions_heading({
                    role: selectedRoleTip.label,
                  })}
                </p>
                <ul className="list-disc space-y-0.5 pl-4 text-muted-foreground">
                  {selectedRoleTip.permissions.map((permission) => (
                    <li key={permission}>{permission}</li>
                  ))}
                </ul>
                {selectedRoleTip.inherited && (
                  <p className="border-t border-border/70 pt-1.5 text-[11px] text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {m.role_tips_inherited_heading()}:
                    </span>{" "}
                    {selectedRoleTip.inherited}
                  </p>
                )}
              </div>
            )}
          </div>

          {errorMessage && (
            <p className="text-xs text-destructive" role="alert">
              {errorMessage}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={inviteMutation.isPending}
            >
              {m.project_invite_cancel()}
            </Button>
            <Button
              type="submit"
              disabled={!selectedCandidate || inviteMutation.isPending}
            >
              {inviteMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="size-4" aria-hidden="true" />
              )}
              <span>
                {inviteMutation.isPending
                  ? m.project_invite_submitting()
                  : m.project_invite_submit()}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
