import * as React from "react"
import { Check, Loader2, Search, UserPlus } from "lucide-react"
import {
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import type { Result } from "@/shared/result"
import {
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  AppAvatar,
} from "@/shared/ui"
import type { InviteChatMemberError } from "../../domain/errors/chat-error"
import type { Chat, ChatParticipantCandidate } from "../../domain/models/chat"
import { filterInvitableChatCandidates } from "../../domain/services/chat-permissions"

export interface InviteChatMemberDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly chat: Chat
  readonly currentUserId: number
  readonly candidates: readonly ChatParticipantCandidate[]
  readonly onInvite: (
    candidate: ChatParticipantCandidate
  ) => Promise<Result<void, InviteChatMemberError>>
}

function getInviteErrorMessage(error: InviteChatMemberError): string {
  switch (error.kind) {
    case "member_already_in_chat":
      return m.chat_invite_already_member()
    case "forbidden":
      return m.chat_invite_forbidden()
    default:
      return error.message || m.chat_invite_error()
  }
}

export function InviteChatMemberDialog({
  open,
  onOpenChange,
  chat,
  currentUserId,
  candidates,
  onInvite,
}: InviteChatMemberDialogProps) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedUserId, setSelectedUserId] = React.useState<number | null>(
    null
  )
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const invitableCandidates = React.useMemo(
    () =>
      filterInvitableChatCandidates(
        candidates,
        chat,
        currentUserId,
        searchQuery
      ),
    [candidates, chat, currentUserId, searchQuery]
  )

  const selectedCandidate = React.useMemo(
    () => candidates.find((c) => c.userId === selectedUserId) ?? null,
    [candidates, selectedUserId]
  )

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setSearchQuery("")
      setSelectedUserId(null)
      setErrorMessage(null)
    }
    onOpenChange(nextOpen)
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selectedCandidate || isSubmitting) {
      return
    }

    setIsSubmitting(true)
    setErrorMessage(null)
    try {
      const result = await onInvite(selectedCandidate)
      if (result.ok) {
        handleOpenChange(false)
        return
      }
      setErrorMessage(getInviteErrorMessage(result.error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{m.chat_invite_dialog_title()}</DialogTitle>
          <DialogDescription>
            {m.chat_invite_dialog_description()}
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
              placeholder={m.chat_invite_search_placeholder()}
              className="pl-9"
              disabled={isSubmitting}
            />
          </div>

          <div className="max-h-60 space-y-1 overflow-y-auto rounded-lg border border-border p-1.5">
            {invitableCandidates.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                {m.chat_invite_no_candidates()}
              </p>
            ) : (
              invitableCandidates.map((candidate) => {
                const isSelected = selectedUserId === candidate.userId
                const displayName = getUserDisplayName(candidate)
                return (
                  <button
                    key={candidate.userId}
                    type="button"
                    disabled={isSubmitting}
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
              disabled={isSubmitting}
            >
              {m.chat_invite_cancel()}
            </Button>
            <Button type="submit" disabled={!selectedCandidate || isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <UserPlus className="size-4" aria-hidden="true" />
              )}
              <span>
                {isSubmitting
                  ? m.chat_invite_submitting()
                  : m.chat_invite_submit()}
              </span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
