import * as React from "react"
import type {
  ActiveMentionTrigger,
  ChatMentionCatalog,
  ChatMentionSuggestion,
} from "../../domain/models/chat-mention"
import {
  applyMentionSuggestion,
  detectActiveMentionTrigger,
  filterMentionSuggestions,
} from "../../domain/services/chat-mentions"

export interface UseMentionAutocompleteOptions {
  readonly value: string
  readonly catalog: ChatMentionCatalog
  readonly maxSuggestions?: number
  readonly onApplyText: (nextText: string) => void
  readonly textareaRef: React.RefObject<HTMLTextAreaElement | null>
}

export interface MentionAutocompleteController {
  readonly isOpen: boolean
  readonly activeTrigger: ActiveMentionTrigger | null
  readonly suggestions: readonly ChatMentionSuggestion[]
  readonly activeIndex: number
  readonly listboxId: string
  readonly activeOptionId: string | undefined
  readonly setActiveIndex: (index: number) => void
  readonly handleTextAndCursorChange: (
    nextText: string,
    cursorIndex: number | null
  ) => void
  readonly handleCursorChange: (cursorIndex: number | null) => void
  readonly handleKeyDown: (
    event: React.KeyboardEvent<HTMLTextAreaElement>
  ) => boolean
  readonly selectSuggestion: (suggestion: ChatMentionSuggestion) => void
  readonly close: () => void
}

export function useMentionAutocomplete({
  value,
  catalog,
  maxSuggestions = 8,
  onApplyText,
  textareaRef,
}: UseMentionAutocompleteOptions): MentionAutocompleteController {
  const listboxId = React.useId()
  const [activeTrigger, setActiveTrigger] =
    React.useState<ActiveMentionTrigger | null>(null)
  const [dismissedStartIndex, setDismissedStartIndex] = React.useState<
    number | null
  >(null)
  const [rawActiveIndex, setRawActiveIndex] = React.useState(0)

  const suggestions = React.useMemo<readonly ChatMentionSuggestion[]>(() => {
    if (!activeTrigger || dismissedStartIndex === activeTrigger.startIndex) {
      return []
    }
    return filterMentionSuggestions(
      catalog,
      activeTrigger.trigger,
      activeTrigger.query,
      maxSuggestions
    )
  }, [activeTrigger, catalog, dismissedStartIndex, maxSuggestions])

  const isOpen = activeTrigger !== null && suggestions.length > 0
  const activeIndex =
    suggestions.length > 0
      ? Math.min(rawActiveIndex, suggestions.length - 1)
      : 0

  const activeOptionId = isOpen
    ? `${listboxId}-option-${activeIndex}`
    : undefined

  const syncTrigger = React.useCallback(
    (text: string, cursorIndex: number | null) => {
      if (cursorIndex === null) {
        setActiveTrigger(null)
        setDismissedStartIndex(null)
        return
      }

      const detected = detectActiveMentionTrigger(text, cursorIndex)
      setActiveTrigger(detected)
      setRawActiveIndex(0)

      if (!detected || detected.startIndex !== dismissedStartIndex) {
        setDismissedStartIndex(null)
      }
    },
    [dismissedStartIndex]
  )

  const handleTextAndCursorChange = React.useCallback(
    (nextText: string, cursorIndex: number | null) => {
      syncTrigger(nextText, cursorIndex)
    },
    [syncTrigger]
  )

  const handleCursorChange = React.useCallback(
    (cursorIndex: number | null) => {
      syncTrigger(value, cursorIndex)
    },
    [syncTrigger, value]
  )

  const close = React.useCallback(() => {
    if (activeTrigger) {
      setDismissedStartIndex(activeTrigger.startIndex)
    }
    setActiveTrigger(null)
  }, [activeTrigger])

  const selectSuggestion = React.useCallback(
    (suggestion: ChatMentionSuggestion) => {
      if (!activeTrigger) {
        return
      }

      const currentText = textareaRef.current?.value ?? value
      const applied = applyMentionSuggestion(
        currentText,
        activeTrigger,
        suggestion
      )

      onApplyText(applied.nextText)
      setActiveTrigger(null)
      setDismissedStartIndex(null)
      setRawActiveIndex(0)

      const restoreCaret = () => {
        const textarea = textareaRef.current
        if (!textarea) {
          return
        }
        textarea.focus()
        textarea.setSelectionRange(
          applied.nextCursorIndex,
          applied.nextCursorIndex
        )
      }

      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(restoreCaret)
      } else {
        restoreCaret()
      }
    },
    [activeTrigger, onApplyText, textareaRef, value]
  )

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>): boolean => {
      if (!isOpen) {
        return false
      }

      if (event.key === "ArrowDown") {
        event.preventDefault()
        setRawActiveIndex((prev) => (prev + 1) % suggestions.length)
        return true
      }

      if (event.key === "ArrowUp") {
        event.preventDefault()
        setRawActiveIndex(
          (prev) => (prev - 1 + suggestions.length) % suggestions.length
        )
        return true
      }

      if (
        (event.key === "Enter" &&
          !event.shiftKey &&
          !event.nativeEvent.isComposing) ||
        event.key === "Tab"
      ) {
        const selected = suggestions[activeIndex]
        if (selected) {
          event.preventDefault()
          selectSuggestion(selected)
          return true
        }
      }

      if (event.key === "Escape") {
        event.preventDefault()
        event.stopPropagation()
        close()
        return true
      }

      return false
    },
    [activeIndex, close, isOpen, selectSuggestion, suggestions]
  )

  return {
    isOpen,
    activeTrigger,
    suggestions,
    activeIndex,
    listboxId,
    activeOptionId,
    setActiveIndex: setRawActiveIndex,
    handleTextAndCursorChange,
    handleCursorChange,
    handleKeyDown,
    selectSuggestion,
    close,
  }
}
