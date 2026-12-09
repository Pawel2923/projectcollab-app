import type * as React from "react"
import { Link } from "@tanstack/react-router"
import { m } from "@/paraglide/messages"
import { parseUtcInstant } from "@/shared/datetime"
import { getAppLocale } from "@/shared/i18n"
import { cn } from "@/shared/lib/utils"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui"
import type {
  ChatMentionTarget,
  ChatMessageSegment,
} from "../../domain/models/chat-mention"
import { getMentionDestination } from "../../domain/services/chat-mentions"

type MentionSegment = Extract<ChatMessageSegment, { readonly kind: "mention" }>

export interface ChatMentionChipProps {
  readonly segment: MentionSegment
  readonly isOwnMessage: boolean
}

function formatTooltipContent(target: ChatMentionTarget): {
  readonly title: string
  readonly description: string
} {
  switch (target.kind) {
    case "user": {
      const title = target.username || target.email
      const description =
        target.username && target.username !== target.email
          ? `${target.email} • ${m.chat_mention_kind_user()}`
          : m.chat_mention_kind_user()
      return { title, description }
    }

    case "project":
      return {
        title: target.name,
        description: m.chat_mention_kind_project(),
      }

    case "issue": {
      const title = target.title
        ? `${target.key} — ${target.title}`
        : target.key
      return {
        title,
        description: target.projectName || m.chat_mention_kind_issue(),
      }
    }

    case "sprint": {
      const locale = getAppLocale()
      const start = target.startDate ? parseUtcInstant(target.startDate) : null
      const end = target.endDate ? parseUtcInstant(target.endDate) : null
      const sprintLabel =
        start && end
          ? m.chat_mention_kind_sprint_dates({
              startDate: start.toLocaleDateString(locale),
              endDate: end.toLocaleDateString(locale),
            })
          : m.chat_mention_kind_sprint()
      const description = target.projectName
        ? `${target.projectName} • ${sprintLabel}`
        : sprintLabel
      return {
        title: target.name,
        description,
      }
    }

    case "chat": {
      const chatTypeLabel =
        target.chatType === "general"
          ? m.chat_mention_kind_chat_general()
          : target.chatType === "direct"
            ? m.chat_mention_kind_chat_direct()
            : m.chat_mention_kind_chat_group()
      return {
        title: target.displayName,
        description: chatTypeLabel,
      }
    }
  }
}

/**
 * Renders a single resolved `@user` or `#resource` mention chip with tooltip.
 *
 * @remarks
 * `#chat` and `#project` mentions navigate client-side via TanStack Router `<Link>`.
 * `#issue` and `#sprint` mentions temporarily render `<a href>` links while
 * those views still live in `/frontend`.
 * TODO(spa-migration): Switch the `legacy-href` branch to client-side
 * navigation via TanStack Router `<Link>` once Issues and Sprints views are
 * migrated to `/spa`.
 */
export function ChatMentionChip({
  segment,
  isOwnMessage,
}: ChatMentionChipProps) {
  const destination = getMentionDestination(segment.target)
  const tooltip = formatTooltipContent(segment.target)

  const baseClassName = cn(
    "inline-flex items-baseline rounded px-1 py-0.5 font-medium transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:outline-none",
    isOwnMessage
      ? "bg-primary-foreground/20 text-primary-foreground hover:bg-primary-foreground/30"
      : "bg-primary/15 text-primary hover:bg-primary/25 dark:bg-primary/25 dark:text-primary-foreground dark:hover:bg-primary/35"
  )

  const linkClassName = cn(baseClassName, "underline-offset-2 hover:underline")

  const handleStopPropagation = (event: React.MouseEvent) => {
    event.stopPropagation()
  }

  let triggerElement: React.ReactElement

  if (destination.kind === "spa-chat") {
    triggerElement = (
      <Link
        to="/organizations/$organizationId/chats/$chatId"
        params={{
          organizationId: String(destination.organizationId),
          chatId: String(destination.chatId),
        }}
        className={linkClassName}
        onClick={handleStopPropagation}
        data-mention-kind={segment.target.kind}
      />
    )
  } else if (destination.kind === "spa-project") {
    triggerElement = (
      <Link
        to="/organizations/$organizationId/projects/$projectId/summary"
        params={{
          organizationId: String(destination.organizationId),
          projectId: String(destination.projectId),
        }}
        className={linkClassName}
        onClick={handleStopPropagation}
        data-mention-kind={segment.target.kind}
      />
    )
  } else if (destination.kind === "spa-sprint") {
    triggerElement = (
      <Link
        to="/organizations/$organizationId/projects/$projectId/sprints"
        params={{
          organizationId: String(destination.organizationId),
          projectId: String(destination.projectId),
        }}
        className={linkClassName}
        onClick={handleStopPropagation}
        data-mention-kind={segment.target.kind}
      />
    )
  } else if (destination.kind === "legacy-href") {
    // Temporary fallback until Issues/Sprints views are migrated to /spa,
    // after which this branch must use TanStack Router <Link> for client-side navigation.
    triggerElement = (
      <a
        href={destination.href}
        className={linkClassName}
        onClick={handleStopPropagation}
        data-mention-kind={segment.target.kind}
      />
    )
  } else {
    triggerElement = (
      <span
        tabIndex={0}
        className={baseClassName}
        onClick={handleStopPropagation}
        data-mention-kind={segment.target.kind}
      />
    )
  }

  return (
    <Tooltip>
      <TooltipTrigger render={triggerElement}>{segment.text}</TooltipTrigger>
      <TooltipContent>
        <div className="flex flex-col gap-0.5">
          <span className="font-semibold">{tooltip.title}</span>
          <span className="text-[11px] text-muted-foreground">
            {tooltip.description}
          </span>
        </div>
      </TooltipContent>
    </Tooltip>
  )
}
