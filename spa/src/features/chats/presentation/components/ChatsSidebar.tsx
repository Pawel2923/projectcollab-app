import * as React from "react"
import { Link } from "@tanstack/react-router"
import {
  ChevronDown,
  ChevronRight,
  Hash,
  Plus,
  Search,
  User,
  Users,
} from "lucide-react"
import { generateUserInitials } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import { AppAvatar, Button, Input } from "@/shared/ui"
import type { Chat } from "../../domain/models/chat"
import {
  categorizeOrganizationChats,
  getChatDisplayName,
  getDirectChatOtherParticipants,
} from "../../domain/services/chat-naming"

const DIRECT_EXPANDED_KEY = "pc_spa_direct_chats_expanded"
const GROUP_EXPANDED_KEY = "pc_spa_group_chats_expanded"

export interface ChatsSidebarProps {
  readonly organizationId: number
  readonly currentUserId: number
  readonly chats: readonly Chat[]
  readonly isLoading?: boolean
  readonly headerTrailingAction?: React.ReactNode
  readonly onOpenCreateChat: () => void
  readonly onSelectChat?: () => void
}

function readStoredBoolean(key: string, fallback: boolean): boolean {
  if (typeof window === "undefined") {
    return fallback
  }
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) {
      return fallback
    }
    return raw !== "false"
  } catch {
    return fallback
  }
}

function writeStoredBoolean(key: string, value: boolean): void {
  if (typeof window === "undefined") {
    return
  }
  try {
    window.localStorage.setItem(key, String(value))
  } catch {
    // ignore storage errors
  }
}

export function ChatsSidebar({
  organizationId,
  currentUserId,
  chats,
  isLoading = false,
  headerTrailingAction,
  onOpenCreateChat,
  onSelectChat,
}: ChatsSidebarProps) {
  const [searchQuery, setSearchQuery] = React.useState("")
  const [directExpanded, setDirectExpanded] = React.useState(() =>
    readStoredBoolean(DIRECT_EXPANDED_KEY, true)
  )
  const [groupExpanded, setGroupExpanded] = React.useState(() =>
    readStoredBoolean(GROUP_EXPANDED_KEY, true)
  )

  const generalChatLabel = m.chat_general_default_name()
  const grouped = React.useMemo(
    () =>
      categorizeOrganizationChats(
        chats,
        currentUserId,
        searchQuery,
        generalChatLabel
      ),
    [chats, currentUserId, searchQuery, generalChatLabel]
  )

  const hasSearch = searchQuery.trim().length > 0
  const totalMatches =
    grouped.general.length + grouped.direct.length + grouped.group.length

  const orgIdParam = String(organizationId)
  const itemBase =
    "flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm leading-none font-medium transition-colors hover:bg-muted [&>span:not([data-slot])]:-my-1 [&>span:not([data-slot])]:py-1 [&>span:not([data-slot])]:cap-trim"
  const itemInactive = "text-muted-foreground hover:text-foreground"
  const itemActive = "bg-primary/10 text-foreground"

  const toggleDirect = () => {
    setDirectExpanded((prev) => {
      const next = !prev
      writeStoredBoolean(DIRECT_EXPANDED_KEY, next)
      return next
    })
  }

  const toggleGroup = () => {
    setGroupExpanded((prev) => {
      const next = !prev
      writeStoredBoolean(GROUP_EXPANDED_KEY, next)
      return next
    })
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-3">
        <h2 className="text-sm font-semibold">{m.chat_sidebar_title()}</h2>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={onOpenCreateChat}
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>{m.chat_new_chat_button()}</span>
          </Button>
          {headerTrailingAction}
        </div>
      </div>

      <div className="border-b border-border p-2.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            autoComplete="off"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder={m.chat_sidebar_search_placeholder()}
            aria-label={m.chat_sidebar_search_aria_label()}
            className="h-8 pl-8 text-xs"
          />
        </div>
      </div>

      <nav
        aria-label={m.chat_sidebar_aria_label()}
        className="flex-1 space-y-4 overflow-y-auto p-2.5"
      >
        {isLoading ? (
          <div className="space-y-2" aria-busy="true">
            {[1, 2, 3, 4].map((slot) => (
              <div
                key={slot}
                className="h-9 animate-pulse rounded-lg bg-muted"
              />
            ))}
          </div>
        ) : hasSearch && totalMatches === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">
            {m.chat_sidebar_no_matches()}
          </p>
        ) : (
          <>
            {grouped.general.length > 0 && (
              <section className="space-y-1">
                <p className="px-2 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  {m.chat_sidebar_section_general()}
                </p>
                {grouped.general.map((chat) => (
                  <Link
                    key={chat.id}
                    to="/organizations/$organizationId/chats/$chatId"
                    params={{
                      organizationId: orgIdParam,
                      chatId: String(chat.id),
                    }}
                    onClick={onSelectChat}
                    className={itemBase}
                    activeProps={{
                      className: itemActive,
                      "aria-current": "page",
                    }}
                    inactiveProps={{ className: itemInactive }}
                  >
                    <Hash className="size-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {getChatDisplayName(
                        chat,
                        currentUserId,
                        generalChatLabel
                      )}
                    </span>
                  </Link>
                ))}
              </section>
            )}

            <section className="space-y-1">
              <button
                type="button"
                onClick={toggleDirect}
                aria-expanded={directExpanded}
                className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground"
              >
                {directExpanded ? (
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                )}
                <span>{m.chat_sidebar_section_direct()}</span>
                <span className="ml-auto text-[10px]">
                  {grouped.direct.length}
                </span>
              </button>

              {directExpanded &&
                (grouped.direct.length === 0 ? (
                  <p className="px-2.5 py-1.5 text-xs text-muted-foreground">
                    {m.chat_sidebar_empty_direct()}
                  </p>
                ) : (
                  grouped.direct.map((chat) => {
                    const displayName = getChatDisplayName(
                      chat,
                      currentUserId,
                      generalChatLabel
                    )
                    const other = getDirectChatOtherParticipants(
                      chat,
                      currentUserId
                    )[0]
                    return (
                      <Link
                        key={chat.id}
                        to="/organizations/$organizationId/chats/$chatId"
                        params={{
                          organizationId: orgIdParam,
                          chatId: String(chat.id),
                        }}
                        onClick={onSelectChat}
                        className={itemBase}
                        activeProps={{
                          className: itemActive,
                          "aria-current": "page",
                        }}
                        inactiveProps={{ className: itemInactive }}
                      >
                        {other ? (
                          <AppAvatar
                            initials={generateUserInitials(other)}
                            src={other.imageUrl ?? null}
                            size="small"
                            ariaLabel={displayName}
                          />
                        ) : (
                          <User
                            className="size-4 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="truncate">{displayName}</span>
                      </Link>
                    )
                  })
                ))}
            </section>

            <section className="space-y-1">
              <button
                type="button"
                onClick={toggleGroup}
                aria-expanded={groupExpanded}
                className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground"
              >
                {groupExpanded ? (
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="size-3.5" aria-hidden="true" />
                )}
                <span>{m.chat_sidebar_section_group()}</span>
                <span className="ml-auto text-[10px]">
                  {grouped.group.length}
                </span>
              </button>

              {groupExpanded &&
                (grouped.group.length === 0 ? (
                  <p className="px-2.5 py-1.5 text-xs text-muted-foreground">
                    {m.chat_sidebar_empty_group()}
                  </p>
                ) : (
                  grouped.group.map((chat) => (
                    <Link
                      key={chat.id}
                      to="/organizations/$organizationId/chats/$chatId"
                      params={{
                        organizationId: orgIdParam,
                        chatId: String(chat.id),
                      }}
                      onClick={onSelectChat}
                      className={cn(itemBase)}
                      activeProps={{
                        className: itemActive,
                        "aria-current": "page",
                      }}
                      inactiveProps={{ className: itemInactive }}
                    >
                      <Users className="size-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {getChatDisplayName(
                          chat,
                          currentUserId,
                          generalChatLabel
                        )}
                      </span>
                    </Link>
                  ))
                ))}
            </section>
          </>
        )}
      </nav>
    </div>
  )
}
