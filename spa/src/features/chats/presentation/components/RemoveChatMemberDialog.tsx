import * as React from "react"
import { Loader2 } from "lucide-react"
import { getUserDisplayName } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import type { Result } from "@/shared/result"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
} from "@/shared/ui"
import type { RemoveChatMemberError } from "../../domain/errors/chat-error"
import type { ChatMember } from "../../domain/models/chat"

export interface RemoveChatMemberDialogProps {
  readonly member: ChatMember | null
  readonly onOpenChange: (open: boolean) => void
  readonly onConfirm: (
    member: ChatMember
  ) => Promise<Result<void, RemoveChatMemberError>>
}

function getRemoveErrorMessage(error: RemoveChatMemberError): string {
  if (error.kind === "forbidden") {
    return m.chat_remove_forbidden()
  }
  return error.message || m.chat_remove_error()
}

export function RemoveChatMemberDialog({
  member,
  onOpenChange,
  onConfirm,
}: RemoveChatMemberDialogProps) {
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const memberDisplayName = member ? getUserDisplayName(member.member) : ""

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isSubmitting) {
      return
    }
    if (!nextOpen) {
      setErrorMessage(null)
    }
    onOpenChange(nextOpen)
  }

  const handleConfirm = async () => {
    if (!member || isSubmitting) {
      return
    }

    setIsSubmitting(true)
    setErrorMessage(null)
    try {
      const result = await onConfirm(member)
      if (!result.ok) {
        setErrorMessage(getRemoveErrorMessage(result.error))
        return
      }
      onOpenChange(false)
    } catch {
      setErrorMessage(m.chat_remove_error())
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AlertDialog open={Boolean(member)} onOpenChange={handleOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{m.chat_remove_dialog_title()}</AlertDialogTitle>
          <AlertDialogDescription>
            {m.chat_remove_dialog_description({ member: memberDisplayName })}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
          >
            {errorMessage}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>
            {m.chat_remove_cancel()}
          </AlertDialogCancel>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void handleConfirm()}
            disabled={isSubmitting}
          >
            {isSubmitting && (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {isSubmitting
                ? m.chat_remove_submitting()
                : m.chat_remove_confirm()}
            </span>
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
