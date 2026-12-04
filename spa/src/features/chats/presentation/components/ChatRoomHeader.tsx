import { Hash, UserPlus, Users } from "lucide-react"
import {
  Avatar,
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import { m } from "@/paraglide/messages"
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/shared/ui"
import type { Chat } from "../../domain/models/chat"
import {
  getChatDisplayName,
  getDirectChatOtherParticipants,
} from "../../domain/services/chat-naming"
import { canInviteMembersToChat } from "../../domain/services/chat-permissions"

export interface ChatRoomHeaderProps {
  readonly chat: Chat
  readonly currentUserId: number
  readonly onOpenInviteDialog?: () => void
}

function formatGroupMemberCount(count: number): string {
  if (count === 1) {
    return m.chat_group_members_one()
  }
  return m.chat_group_members_other({ count: String(count) })
}

export function ChatRoomHeader({
  chat,
  currentUserId,
  onOpenInviteDialog,
}: ChatRoomHeaderProps) {
  const displayName = getChatDisplayName(chat, currentUserId)
  const otherParticipants = getDirectChatOtherParticipants(chat, currentUserId)
  const primaryDirectParticipant = otherParticipants[0] ?? null
  const canInvite = canInviteMembersToChat(chat, currentUserId)

  const subtitle = (() => {
    if (chat.type === "general") {
      return m.chat_general_header_subtitle()
    }
    if (chat.type === "direct") {
      return primaryDirectParticipant?.email ?? m.chat_direct_header_subtitle()
    }
    return formatGroupMemberCount(chat.chatMembers.length)
  })()

  return (
    <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
      <div className="flex min-w-0 items-center gap-3">
        {chat.type === "direct" && primaryDirectParticipant ? (
          <Avatar
            initials={generateUserInitials(primaryDirectParticipant)}
            size="small"
            ariaLabel={displayName}
          />
        ) : (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {chat.type === "general" ? (
              <Hash className="size-4" aria-hidden="true" />
            ) : (
              <Users className="size-4" aria-hidden="true" />
            )}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-base font-semibold">{displayName}</h1>
          <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {chat.type === "group" && chat.chatMembers.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={m.chat_participants_button_aria_label()}
                />
              }
            >
              <Users className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">
                {chat.chatMembers.length}
              </span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuGroup>
                <DropdownMenuLabel>
                  {m.chat_participants_title()} ({chat.chatMembers.length})
                </DropdownMenuLabel>
                {chat.chatMembers.map((chatMember) => {
                  const memberName = getUserDisplayName(chatMember.member)
                  return (
                    <DropdownMenuItem
                      key={chatMember.id}
                      className="pointer-events-none gap-2"
                    >
                      <Avatar
                        initials={generateUserInitials(chatMember.member)}
                        size="small"
                        ariaLabel={memberName}
                      />
                      <span className="truncate text-sm">{memberName}</span>
                    </DropdownMenuItem>
                  )
                })}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        {canInvite && onOpenInviteDialog && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onOpenInviteDialog}
          >
            <UserPlus className="size-4" aria-hidden="true" />
            <span>{m.chat_invite_member_button()}</span>
          </Button>
        )}
      </div>
    </header>
  )
}
