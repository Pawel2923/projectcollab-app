import * as React from "react"
import { Loader2Icon } from "lucide-react"
import {
  Avatar,
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from "@/shared/ui"
import type {
  InvitableUser,
  OrganizationMember,
} from "../../domain/models/organization"
import { filterAvailableUsersForInvite } from "../../domain/services/organization-filtering"
import {
  useInvitableUsersQuery,
  useInviteOrganizationMemberMutation,
} from "../hooks/use-organizations"

export interface InviteOrganizationMemberDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly organizationId: number
  readonly existingMembers: readonly OrganizationMember[]
  readonly onInvited?: (userDisplayName: string) => void
}

export function InviteOrganizationMemberDialog({
  open,
  onOpenChange,
  organizationId,
  existingMembers,
  onInvited,
}: InviteOrganizationMemberDialogProps) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedUser, setSelectedUser] = React.useState<InvitableUser | null>(
    null
  )
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const usersQuery = useInvitableUsersQuery(open)
  const inviteMutation = useInviteOrganizationMemberMutation()

  const resetDialogState = React.useCallback(() => {
    setSearchQuery("")
    setSelectedUser(null)
    setSubmitError(null)
  }, [])

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetDialogState()
    }
    onOpenChange(nextOpen)
  }

  const allUsers = React.useMemo(() => usersQuery.data ?? [], [usersQuery.data])

  const availableWithoutSearch = React.useMemo(
    () => filterAvailableUsersForInvite(allUsers, existingMembers, ""),
    [allUsers, existingMembers]
  )

  const filteredUsers = React.useMemo(
    () => filterAvailableUsersForInvite(allUsers, existingMembers, searchQuery),
    [allUsers, existingMembers, searchQuery]
  )

  const handleInvite = async () => {
    if (!selectedUser) {
      return
    }

    setSubmitError(null)

    try {
      const result = await inviteMutation.mutateAsync({
        organizationId,
        userId: selectedUser.id,
      })

      if (!result.ok) {
        setSubmitError(
          result.error.kind === "member_already_exists"
            ? m.organizations_invite_already_member()
            : m.organizations_invite_error()
        )
        return
      }

      const displayName = getUserDisplayName(selectedUser)
      handleOpenChange(false)
      onInvited?.(displayName)
    } catch {
      setSubmitError(m.organizations_invite_error())
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md" closeLabel={m.common_close()}>
        <DialogHeader>
          <DialogTitle>{m.organizations_invite_title()}</DialogTitle>
          <DialogDescription>
            {m.organizations_invite_description()}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Input
            placeholder={m.organizations_invite_search_placeholder()}
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            disabled={usersQuery.isLoading || inviteMutation.isPending}
          />

          {usersQuery.isError && (
            <div
              role="alert"
              className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
            >
              {m.organizations_invite_load_users_error()}
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
            >
              {submitError}
            </div>
          )}

          {usersQuery.isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2Icon className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="rounded-md border py-8 text-center text-sm text-muted-foreground">
              {availableWithoutSearch.length === 0
                ? m.organizations_invite_empty_all_members()
                : m.organizations_invite_empty_search()}
            </div>
          ) : (
            <div className="h-[300px] overflow-y-auto rounded-md border">
              <div className="space-y-1 p-2">
                {filteredUsers.map((user) => {
                  const displayName = getUserDisplayName(user)
                  const isSelected = selectedUser?.id === user.id

                  return (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => setSelectedUser(user)}
                      disabled={inviteMutation.isPending}
                      aria-pressed={isSelected}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-md p-3 text-left transition-colors hover:bg-accent",
                        isSelected && "bg-accent ring-2 ring-primary"
                      )}
                    >
                      <Avatar
                        initials={generateUserInitials(user)}
                        size="medium"
                        ariaLabel={displayName}
                      />
                      <div className="flex min-w-0 flex-col items-start">
                        <span className="truncate font-medium">
                          {displayName}
                        </span>
                        {user.username && (
                          <span className="truncate text-xs text-muted-foreground">
                            {user.email}
                          </span>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={inviteMutation.isPending}
          >
            {m.organizations_invite_cancel()}
          </Button>
          <Button
            type="button"
            onClick={() => void handleInvite()}
            disabled={!selectedUser || inviteMutation.isPending}
          >
            {inviteMutation.isPending && (
              <Loader2Icon className="h-4 w-4 animate-spin" />
            )}
            <span>{m.organizations_invite_submit()}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
