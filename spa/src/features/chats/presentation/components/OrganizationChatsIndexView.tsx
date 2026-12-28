import { Navigate } from "@tanstack/react-router"
import { MessageSquare, Plus, RefreshCw } from "lucide-react"
import { useUserContext } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { Button } from "@/shared/ui"
import { selectDefaultChat } from "../../domain/services/chat-selection"
import { useUserOrganizationChatsQuery } from "../hooks/use-organization-chats"
import { useChatsWorkspaceContext } from "./OrganizationChatsLayout"

export interface OrganizationChatsIndexViewProps {
  readonly organizationId: number
}

export function OrganizationChatsIndexView({
  organizationId,
}: OrganizationChatsIndexViewProps) {
  const userContext = useUserContext()
  const workspace = useChatsWorkspaceContext()
  const currentUserId = userContext?.user?.id ?? null

  const chatsQuery = useUserOrganizationChatsQuery(
    organizationId,
    currentUserId
  )

  const isLoading =
    Boolean(userContext?.isLoading) ||
    (currentUserId !== null && chatsQuery.isLoading)

  if (isLoading) {
    return (
      <div
        className="flex flex-1 flex-col space-y-4 p-6"
        aria-busy="true"
        aria-label={m.chat_loading_aria_label()}
      >
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-12 w-2/3 animate-pulse rounded-2xl bg-muted" />
        <div className="ml-auto h-12 w-1/2 animate-pulse rounded-2xl bg-muted" />
      </div>
    )
  }

  if (chatsQuery.isError) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <p className="text-base font-semibold text-destructive">
          {m.chat_load_error_title()}
        </p>
        <p className="max-w-md text-sm text-muted-foreground">
          {m.chat_load_error_description()}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void chatsQuery.refetch()}
          disabled={chatsQuery.isFetching}
        >
          <RefreshCw className="size-3.5" aria-hidden="true" />
          <span>{m.chat_retry_button()}</span>
        </Button>
      </div>
    )
  }

  const defaultChat = selectDefaultChat(chatsQuery.data ?? [])
  if (defaultChat) {
    return (
      <Navigate
        to="/organizations/$organizationId/chats/$chatId"
        params={{
          organizationId: String(organizationId),
          chatId: String(defaultChat.id),
        }}
        replace
      />
    )
  }

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <MessageSquare
        className="size-9 text-muted-foreground"
        aria-hidden="true"
      />
      <p className="text-base font-semibold">
        {m.chat_empty_workspace_title()}
      </p>
      <p className="max-w-md text-sm text-muted-foreground">
        {m.chat_empty_workspace_description()}
      </p>
      {workspace && (
        <Button
          type="button"
          size="sm"
          onClick={workspace.openCreateChatDialog}
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>{m.chat_new_chat_button()}</span>
        </Button>
      )}
    </div>
  )
}
