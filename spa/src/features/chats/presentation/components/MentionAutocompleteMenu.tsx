import * as React from "react"
import {
  CalendarRange,
  CircleDot,
  FolderKanban,
  Hash,
  MessageSquare,
  Users,
} from "lucide-react"
import { generateUserInitials } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import { AppAvatar } from "@/shared/ui"
import type { ChatMentionSuggestion } from "../../domain/models/chat-mention"

export interface MentionAutocompleteMenuProps {
  readonly isOpen: boolean
  readonly listboxId: string
  readonly suggestions: readonly ChatMentionSuggestion[]
  readonly activeIndex: number
  readonly onHighlight: (index: number) => void
  readonly onSelect: (suggestion: ChatMentionSuggestion) => void
}

function getKindBadge(suggestion: ChatMentionSuggestion): string {
  switch (suggestion.target.kind) {
    case "user":
      return m.chat_mention_kind_user()
    case "project":
      return m.chat_mention_kind_project()
    case "issue":
      return m.chat_mention_kind_issue()
    case "sprint":
      return m.chat_mention_kind_sprint()
    case "chat":
      switch (suggestion.target.chatType) {
        case "general":
          return m.chat_mention_kind_chat_general()
        case "direct":
          return m.chat_mention_kind_chat_direct()
        case "group":
        default:
          return m.chat_mention_kind_chat_group()
      }
  }
}

function SuggestionIcon({
  suggestion,
}: {
  readonly suggestion: ChatMentionSuggestion
}) {
  switch (suggestion.target.kind) {
    case "user":
      return (
        <AppAvatar
          initials={generateUserInitials(suggestion.target)}
          src={suggestion.target.imageUrl ?? null}
          size="small"
          ariaLabel={suggestion.primaryLabel}
        />
      )
    case "issue":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <CircleDot className="size-3.5" aria-hidden="true" />
        </span>
      )
    case "project":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <FolderKanban className="size-3.5" aria-hidden="true" />
        </span>
      )
    case "sprint":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
          <CalendarRange className="size-3.5" aria-hidden="true" />
        </span>
      )
    case "chat":
      return (
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
          {suggestion.target.chatType === "general" ? (
            <Hash className="size-3.5" aria-hidden="true" />
          ) : suggestion.target.chatType === "group" ? (
            <Users className="size-3.5" aria-hidden="true" />
          ) : (
            <MessageSquare className="size-3.5" aria-hidden="true" />
          )}
        </span>
      )
  }
}

export function MentionAutocompleteMenu({
  isOpen,
  listboxId,
  suggestions,
  activeIndex,
  onHighlight,
  onSelect,
}: MentionAutocompleteMenuProps) {
  const activeItemRef = React.useRef<HTMLButtonElement | null>(null)

  React.useEffect(() => {
    if (!isOpen) {
      return
    }
    const element = activeItemRef.current
    if (element && typeof element.scrollIntoView === "function") {
      element.scrollIntoView({ block: "nearest" })
    }
  }, [activeIndex, isOpen])

  if (!isOpen || suggestions.length === 0) {
    return null
  }

  return (
    <div
      id={listboxId}
      role="listbox"
      aria-label={m.chat_mention_suggestions_aria_label()}
      className="absolute bottom-full left-0 z-50 mb-1.5 max-h-60 w-full max-w-md overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg"
    >
      {suggestions.map((suggestion, index) => {
        const isActive = index === activeIndex
        const optionId = `${listboxId}-option-${index}`

        return (
          <button
            key={suggestion.id}
            ref={isActive ? activeItemRef : undefined}
            id={optionId}
            type="button"
            role="option"
            aria-selected={isActive}
            onMouseEnter={() => onHighlight(index)}
            onMouseDown={(event) => {
              event.preventDefault()
              onSelect(suggestion)
            }}
            className={cn(
              "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
              isActive
                ? "bg-accent text-accent-foreground"
                : "text-popover-foreground hover:bg-muted"
            )}
          >
            <SuggestionIcon suggestion={suggestion} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="truncate font-medium">
                  {`${suggestion.trigger}${suggestion.primaryLabel}`}
                </span>
                <span className="ml-auto shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {getKindBadge(suggestion)}
                </span>
              </div>
              {suggestion.secondaryLabel && (
                <p className="truncate text-xs text-muted-foreground">
                  {suggestion.secondaryLabel}
                </p>
              )}
            </div>
          </button>
        )
      })}
    </div>
  )
}
