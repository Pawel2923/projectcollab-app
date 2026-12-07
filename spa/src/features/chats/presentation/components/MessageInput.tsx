import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, Send } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import type { Result } from "@/shared/result"
import { Button } from "@/shared/ui"
import {
  sendMessageSchema,
  type SendMessageFormData,
} from "../../application/validation/send-message.schema"
import type { SendChatMessageError } from "../../domain/errors/chat-error"
import type { ChatMessage } from "../../domain/models/chat"
import {
  EMPTY_CHAT_MENTION_CATALOG,
  type ChatMentionCatalog,
} from "../../domain/models/chat-mention"
import { useMentionAutocomplete } from "../hooks/use-mention-autocomplete"
import { MentionAutocompleteMenu } from "./MentionAutocompleteMenu"
import { ReplyPreview } from "./ReplyPreview"

export interface MessageInputProps {
  readonly chatIri: string
  readonly replyingTo: ChatMessage | null
  readonly onCancelReply: () => void
  readonly mentionCatalog?: ChatMentionCatalog
  readonly onSendMessage: (payload: {
    readonly chatIri: string
    readonly content: string
    readonly parentIri?: string
  }) => Promise<Result<ChatMessage, SendChatMessageError>>
}

export function MessageInput({
  chatIri,
  replyingTo,
  onCancelReply,
  mentionCatalog = EMPTY_CHAT_MENTION_CATALOG,
  onSendMessage,
}: MessageInputProps) {
  const [serverError, setServerError] = React.useState<string | null>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<SendMessageFormData>({
    resolver: zodResolver(sendMessageSchema),
    defaultValues: { content: "" },
  })

  const watchedContent = useWatch({ control, name: "content" }) ?? ""
  const isEmpty = watchedContent.trim().length === 0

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

  const onSubmit = async (data: SendMessageFormData) => {
    setServerError(null)
    const result = await onSendMessage({
      chatIri,
      content: data.content,
      parentIri: replyingTo?.iri,
    })

    if (result.ok) {
      reset({ content: "" })
      mentionAutocomplete.close()
      onCancelReply()
      return
    }

    setServerError(result.error.message || m.chat_send_error())
  }

  const submitForm = handleSubmit(onSubmit)

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionAutocomplete.handleKeyDown(event)) {
      return
    }

    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      if (!isSubmitting && !isEmpty) {
        void submitForm()
      }
    }
  }

  const contentError = errors.content?.message ?? serverError

  return (
    <div className="flex flex-col border-t border-border bg-background">
      {replyingTo && (
        <ReplyPreview message={replyingTo} onCancel={onCancelReply} />
      )}
      <form
        onSubmit={(event) => {
          void submitForm(event)
        }}
        noValidate
        className="flex flex-col gap-2 p-4"
      >
        <div className="flex items-stretch gap-2">
          <div className="relative min-w-0 flex-1">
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
              disabled={isSubmitting}
              aria-label={m.chat_input_aria_label()}
              aria-invalid={contentError ? "true" : undefined}
              aria-autocomplete="list"
              aria-expanded={mentionAutocomplete.isOpen}
              aria-controls={
                mentionAutocomplete.isOpen
                  ? mentionAutocomplete.listboxId
                  : undefined
              }
              aria-activedescendant={mentionAutocomplete.activeOptionId}
              placeholder={m.chat_input_placeholder()}
              className={cn(
                "min-h-[50px] w-full min-w-0 resize-none rounded-md border border-input bg-input/30 px-3 py-2 text-base transition-[color,box-shadow] outline-none placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
                "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50",
                "aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40"
              )}
            />
          </div>
          <Button
            type="submit"
            disabled={isSubmitting || isEmpty}
            className="h-auto shrink-0 self-stretch px-4"
          >
            {isSubmitting ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )}
            <span>{m.chat_send_button()}</span>
          </Button>
        </div>
        {contentError && (
          <p className="text-xs text-destructive" role="alert">
            {contentError}
          </p>
        )}
      </form>
    </div>
  )
}
