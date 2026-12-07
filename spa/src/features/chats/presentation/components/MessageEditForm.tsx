import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2 } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import type { Result } from "@/shared/result"
import { Button } from "@/shared/ui"
import {
  editMessageSchema,
  type EditMessageFormData,
} from "../../application/validation/edit-message.schema"
import type { EditChatMessageError } from "../../domain/errors/chat-error"
import type { ChatMessage } from "../../domain/models/chat"
import {
  EMPTY_CHAT_MENTION_CATALOG,
  type ChatMentionCatalog,
} from "../../domain/models/chat-mention"
import { useMentionAutocomplete } from "../hooks/use-mention-autocomplete"
import { MentionAutocompleteMenu } from "./MentionAutocompleteMenu"

export interface MessageEditFormProps {
  readonly message: ChatMessage
  readonly mentionCatalog?: ChatMentionCatalog
  readonly onCancel: () => void
  readonly onSave: (
    messageId: number,
    content: string
  ) => Promise<Result<ChatMessage, EditChatMessageError>>
}

export function MessageEditForm({
  message,
  mentionCatalog = EMPTY_CHAT_MENTION_CATALOG,
  onCancel,
  onSave,
}: MessageEditFormProps) {
  const [serverError, setServerError] = React.useState<string | null>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<EditMessageFormData>({
    resolver: zodResolver(editMessageSchema),
    defaultValues: { content: message.content },
  })

  const watchedContent = useWatch({ control, name: "content" }) ?? ""

  const mentionAutocomplete = useMentionAutocomplete({
    value: watchedContent,
    catalog: mentionCatalog,
    textareaRef,
    onApplyText: (nextText) => {
      setValue("content", nextText, {
        shouldDirty: true,
        shouldValidate: true,
      })
    },
  })

  const contentRegistration = register("content")

  const onSubmit = async (data: EditMessageFormData) => {
    const trimmed = data.content.trim()
    if (trimmed === message.content) {
      onCancel()
      return
    }

    setServerError(null)
    const result = await onSave(message.id, trimmed)
    if (result.ok) {
      onCancel()
      return
    }

    setServerError(result.error.message || m.chat_edit_error())
  }

  const submitForm = handleSubmit(onSubmit)
  const contentError = errors.content?.message ?? serverError

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionAutocomplete.handleKeyDown(event)) {
      return
    }

    if (event.key === "Escape") {
      event.preventDefault()
      onCancel()
      return
    }
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      if (!isSubmitting) {
        void submitForm()
      }
    }
  }

  return (
    <form
      onSubmit={(event) => {
        void submitForm(event)
      }}
      noValidate
      className="flex w-full min-w-60 flex-col gap-2 rounded-xl border border-border bg-background p-2.5 text-foreground shadow-xs"
    >
      <div className="relative">
        <MentionAutocompleteMenu
          isOpen={mentionAutocomplete.isOpen}
          listboxId={mentionAutocomplete.listboxId}
          suggestions={mentionAutocomplete.suggestions}
          activeIndex={mentionAutocomplete.activeIndex}
          onHighlight={mentionAutocomplete.setActiveIndex}
          onSelect={mentionAutocomplete.selectSuggestion}
        />
        <textarea
          {...contentRegistration}
          ref={(element) => {
            contentRegistration.ref(element)
            textareaRef.current = element
          }}
          rows={2}
          autoFocus
          disabled={isSubmitting}
          onChange={(event) => {
            void contentRegistration.onChange(event)
            mentionAutocomplete.handleTextAndCursorChange(
              event.target.value,
              event.target.selectionStart
            )
          }}
          onClick={(event) => {
            mentionAutocomplete.handleCursorChange(
              event.currentTarget.selectionStart
            )
          }}
          onKeyUp={(event) => {
            if (
              event.key === "ArrowLeft" ||
              event.key === "ArrowRight" ||
              event.key === "Home" ||
              event.key === "End"
            ) {
              mentionAutocomplete.handleCursorChange(
                event.currentTarget.selectionStart
              )
            }
          }}
          onKeyDown={handleKeyDown}
          aria-label={m.chat_action_edit()}
          aria-invalid={contentError ? "true" : undefined}
          aria-autocomplete="list"
          aria-expanded={mentionAutocomplete.isOpen}
          aria-controls={
            mentionAutocomplete.isOpen
              ? mentionAutocomplete.listboxId
              : undefined
          }
          aria-activedescendant={mentionAutocomplete.activeOptionId}
          className={cn(
            "min-h-[44px] w-full resize-none rounded-md border border-input bg-input/30 px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-50",
            "aria-invalid:border-destructive aria-invalid:ring-destructive/20"
          )}
        />
      </div>
      {contentError && (
        <p className="text-xs text-destructive" role="alert">
          {contentError}
        </p>
      )}
      <div className="flex items-center justify-end gap-1.5">
        <Button
          type="button"
          variant="ghost"
          size="xs"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          {m.chat_edit_cancel()}
        </Button>
        <Button type="submit" size="xs" disabled={isSubmitting}>
          {isSubmitting && (
            <Loader2 className="size-3 animate-spin" aria-hidden="true" />
          )}
          <span>{m.chat_edit_save()}</span>
        </Button>
      </div>
    </form>
  )
}
