import * as React from "react"
import { useNavigate } from "@tanstack/react-router"
import { Menu, Plus, X } from "lucide-react"
import { useUserContext } from "@/features/authentication"
import { useOrganizationMembersQuery } from "@/features/organizations"
import { m } from "@/paraglide/messages"
import {
  Button,
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/shared/ui"
import type { Chat, ChatParticipantCandidate } from "../../domain/models/chat"
import {
  useCreateDirectChatMutation,
  useCreateGroupChatMutation,
  useOrganizationChatsRealtimeSync,
  useUserOrganizationChatsQuery,
} from "../hooks/use-organization-chats"
import { ChatsSidebar } from "./ChatsSidebar"
import { CreateChatDialog } from "./CreateChatDialog"

interface ChatsWorkspaceContextValue {
  readonly openCreateChatDialog: () => void
  readonly candidates: readonly ChatParticipantCandidate[]
}

const ChatsWorkspaceContext =
  React.createContext<ChatsWorkspaceContextValue | null>(null)

export function useChatsWorkspaceContext(): ChatsWorkspaceContextValue | null {
  return React.useContext(ChatsWorkspaceContext)
}

export interface OrganizationChatsLayoutProps {
  readonly organizationId: number
  readonly children: React.ReactNode
}

export function OrganizationChatsLayout({
  organizationId,
  children,
}: OrganizationChatsLayoutProps) {
  const navigate = useNavigate()
  const userContext = useUserContext()
  const currentUser = userContext?.user ?? null
  const currentUserId = currentUser?.id ?? null

  const [isCreateOpen, setIsCreateOpen] = React.useState(false)
  const [isMobileSheetOpen, setIsMobileSheetOpen] = React.useState(false)

  const chatsQuery = useUserOrganizationChatsQuery(
    organizationId,
    currentUserId
  )
  const membersQuery = useOrganizationMembersQuery(organizationId)

  useOrganizationChatsRealtimeSync(organizationId, currentUserId)

  const createDirectMutation = useCreateDirectChatMutation(
    organizationId,
    currentUserId
  )
  const createGroupMutation = useCreateGroupChatMutation(
    organizationId,
    currentUserId
  )

  const candidates = React.useMemo<readonly ChatParticipantCandidate[]>(() => {
    const orgMembers = membersQuery.data ?? []
    return orgMembers
      .filter((member) => !member.isBlocked)
      .map((member) => ({
        userId: member.member.id,
        userIri: `/core-api/users/${member.member.id}`,
        email: member.member.email,
        username: member.member.username,
        imageUrl: member.member.imageUrl ?? null,
      }))
  }, [membersQuery.data])

  const openCreateChatDialog = React.useCallback(() => {
    setIsMobileSheetOpen(false)
    setIsCreateOpen(true)
  }, [])

  const handleChatReady = React.useCallback(
    (chat: Chat) => {
      void navigate({
        to: "/organizations/$organizationId/chats/$chatId",
        params: {
          organizationId: String(organizationId),
          chatId: String(chat.id),
        },
      })
    },
    [navigate, organizationId]
  )

  const workspaceContextValue = React.useMemo<ChatsWorkspaceContextValue>(
    () => ({
      openCreateChatDialog,
      candidates,
    }),
    [openCreateChatDialog, candidates]
  )

  const chats = chatsQuery.data ?? []
  const isLoadingChats =
    Boolean(userContext?.isLoading) ||
    (currentUserId !== null && chatsQuery.isLoading)

  return (
    <ChatsWorkspaceContext.Provider value={workspaceContextValue}>
      <div className="mx-auto flex h-[calc(100dvh-9.5rem)] w-full max-w-screen-2xl flex-col p-3 md:h-[calc(100dvh-10.5rem)] md:p-4 lg:h-[calc(100dvh-5.25rem)] lg:p-6">
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground md:flex-row">
          {/* Mobile chats bar + Sheet drawer */}
          <div className="flex items-center justify-between gap-2 border-b border-border px-3 py-2 md:hidden">
            <Sheet open={isMobileSheetOpen} onOpenChange={setIsMobileSheetOpen}>
              <SheetTrigger
                render={<Button type="button" variant="outline" size="sm" />}
              >
                <Menu className="size-4" aria-hidden="true" />
                <span>{m.chat_sidebar_open_list()}</span>
              </SheetTrigger>
              <SheetContent
                side="left"
                showCloseButton={false}
                className="w-80 gap-0 p-0"
              >
                <SheetHeader className="sr-only">
                  <SheetTitle>{m.chat_sidebar_title()}</SheetTitle>
                </SheetHeader>
                {currentUserId !== null && (
                  <ChatsSidebar
                    organizationId={organizationId}
                    currentUserId={currentUserId}
                    chats={chats}
                    isLoading={isLoadingChats}
                    headerTrailingAction={
                      <SheetClose
                        render={<Button variant="ghost" size="icon-xs" />}
                      >
                        <X className="size-4" aria-hidden="true" />
                        <span className="sr-only">Close</span>
                      </SheetClose>
                    }
                    onOpenCreateChat={openCreateChatDialog}
                    onSelectChat={() => setIsMobileSheetOpen(false)}
                  />
                )}
              </SheetContent>
            </Sheet>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={openCreateChatDialog}
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>{m.chat_new_chat_button()}</span>
            </Button>
          </div>

          {/* Desktop persistent chats sidebar */}
          <aside className="hidden w-72 shrink-0 border-r border-border md:block">
            {currentUserId !== null && (
              <ChatsSidebar
                organizationId={organizationId}
                currentUserId={currentUserId}
                chats={chats}
                isLoading={isLoadingChats}
                onOpenCreateChat={openCreateChatDialog}
              />
            )}
          </aside>

          {/* Active conversation pane */}
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>
        </div>
      </div>

      {currentUser && (
        <CreateChatDialog
          open={isCreateOpen}
          onOpenChange={setIsCreateOpen}
          currentUserId={currentUser.id}
          currentUserEmail={currentUser.email}
          candidates={candidates}
          existingChats={chats}
          onCreateDirectChat={(payload) =>
            createDirectMutation.mutateAsync(payload)
          }
          onCreateGroupChat={(payload) =>
            createGroupMutation.mutateAsync(payload)
          }
          onChatReady={handleChatReady}
        />
      )}
    </ChatsWorkspaceContext.Provider>
  )
}
