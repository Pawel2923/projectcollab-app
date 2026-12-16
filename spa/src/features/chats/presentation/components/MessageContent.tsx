import * as React from "react"
import {
  EMPTY_CHAT_MENTION_CATALOG,
  type ChatMentionCatalog,
} from "../../domain/models/chat-mention"
import { parseChatMentions } from "../../domain/services/chat-mentions"
import { ChatMentionChip } from "./ChatMentionChip"

export interface MessageContentProps {
  readonly content: string
  readonly mentionCatalog?: ChatMentionCatalog
  readonly isOwnMessage?: boolean
}

export function MessageContent({
  content,
  mentionCatalog = EMPTY_CHAT_MENTION_CATALOG,
  isOwnMessage = false,
}: MessageContentProps) {
  const segments = React.useMemo(
    () => parseChatMentions(content, mentionCatalog),
    [content, mentionCatalog]
  )

  return (
    <p className="break-words whitespace-pre-wrap">
      {segments.map((segment, index) => {
        if (segment.kind === "mention") {
          return (
            <ChatMentionChip
              key={`${segment.target.kind}-${segment.target.id}-${index}`}
              segment={segment}
              isOwnMessage={isOwnMessage}
            />
          )
        }
        return <React.Fragment key={index}>{segment.text}</React.Fragment>
      })}
    </p>
  )
}
