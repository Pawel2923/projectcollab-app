import * as React from "react"
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query"
import { organizationKeys } from "@/features/organizations"
import { useMercureSubscription } from "@/shared/api"
import type { Result } from "@/shared/result"
import { chatKeys } from "../../application/chat-keys"
import {
  createDirectChatUseCase,
  type CreateDirectChatCommand,
} from "../../application/use-cases/create-direct-chat.use-case"
import {
  createGroupChatUseCase,
  type CreateGroupChatCommand,
} from "../../application/use-cases/create-group-chat.use-case"
import { getChatUseCase } from "../../application/use-cases/get-chat.use-case"
import {
  inviteChatMemberUseCase,
  type InviteChatMemberInput,
} from "../../application/use-cases/invite-chat-member.use-case"
import { listUserOrganizationChatsUseCase } from "../../application/use-cases/list-user-organization-chats.use-case"
import {
  removeChatMemberUseCase,
  type RemoveChatMemberInput,
} from "../../application/use-cases/remove-chat-member.use-case"
import type {
  ChatError,
  CreateChatError,
  GetChatError,
  InviteChatMemberError,
  RemoveChatMemberError,
} from "../../domain/errors/chat-error"
import type { Chat, CreateDirectChatOutcome } from "../../domain/models/chat"
import { isChatParticipant } from "../../domain/services/chat-permissions"
import {
  removeOrganizationChat,
  upsertOrganizationChat,
} from "../../domain/services/chat-selection"
import { ChatMapper } from "../../infrastructure/mappers/chat.mapper"

export function useUserOrganizationChatsQuery(
  organizationId: number,
  currentUserId: number | null
): UseQueryResult<readonly Chat[], ChatError> {
  return useQuery({
    queryKey: chatKeys.organizationChats(organizationId, currentUserId ?? 0),
    enabled: organizationId > 0 && currentUserId !== null,
    queryFn: async () => {
      if (currentUserId === null) {
        return []
      }

      const result = await listUserOrganizationChatsUseCase.execute({
        organizationId,
        memberUserId: currentUserId,
      })

      if (!result.ok) {
        throw result.error
      }

      return result.value
    },
  })
}

export function useChatDetailQuery(
  organizationId: number,
  chatId: number,
  currentUserId: number | null
): UseQueryResult<Chat, GetChatError> {
  const queryClient = useQueryClient()

  return useQuery({
    queryKey: chatKeys.detail(chatId),
    enabled: organizationId > 0 && chatId > 0 && currentUserId !== null,
    initialData: () => {
      if (currentUserId === null) {
        return undefined
      }
      const list = queryClient.getQueryData<readonly Chat[]>(
        chatKeys.organizationChats(organizationId, currentUserId)
      )
      return list?.find((chat) => chat.id === chatId)
    },
    initialDataUpdatedAt: () => {
      if (currentUserId === null) {
        return undefined
      }
      return queryClient.getQueryState(
        chatKeys.organizationChats(organizationId, currentUserId)
      )?.dataUpdatedAt
    },
    queryFn: async () => {
      const result = await getChatUseCase.execute({ organizationId, chatId })
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
    retry: (failureCount, error) => {
      if (error.kind === "not_found" || error.kind === "forbidden") {
        return false
      }
      return failureCount < 1
    },
  })
}

export function useCreateDirectChatMutation(
  organizationId: number,
  currentUserId: number | null
): UseMutationResult<
  Result<CreateDirectChatOutcome, CreateChatError>,
  never,
  Omit<CreateDirectChatCommand, "organizationId" | "currentUserId">
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload) =>
      createDirectChatUseCase.execute({
        ...payload,
        organizationId,
        currentUserId: currentUserId ?? 0,
      }),
    onSuccess: (result) => {
      if (!result.ok || currentUserId === null) {
        return
      }
      const { chat, wasCreated } = result.value
      queryClient.setQueryData<Chat>(chatKeys.detail(chat.id), chat)
      if (wasCreated) {
        queryClient.setQueryData<readonly Chat[]>(
          chatKeys.organizationChats(organizationId, currentUserId),
          (prev) => upsertOrganizationChat(prev ?? [], chat)
        )
        void queryClient.invalidateQueries({
          queryKey: organizationKeys.recentChats(organizationId),
        })
      }
    },
  })
}

export function useCreateGroupChatMutation(
  organizationId: number,
  currentUserId: number | null
): UseMutationResult<
  Result<Chat, CreateChatError>,
  never,
  Omit<CreateGroupChatCommand, "organizationId">
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (payload) =>
      createGroupChatUseCase.execute({
        ...payload,
        organizationId,
      }),
    onSuccess: (result) => {
      if (!result.ok || currentUserId === null) {
        return
      }
      const chat = result.value
      queryClient.setQueryData<Chat>(chatKeys.detail(chat.id), chat)
      queryClient.setQueryData<readonly Chat[]>(
        chatKeys.organizationChats(organizationId, currentUserId),
        (prev) => upsertOrganizationChat(prev ?? [], chat)
      )
      void queryClient.invalidateQueries({
        queryKey: organizationKeys.recentChats(organizationId),
      })
    },
  })
}

export function useInviteChatMemberMutation(
  organizationId: number,
  chatId: number,
  currentUserId: number | null
): UseMutationResult<
  Result<void, InviteChatMemberError>,
  never,
  InviteChatMemberInput
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input) => inviteChatMemberUseCase.execute(input),
    onSuccess: (result) => {
      if (!result.ok) {
        return
      }
      void queryClient.invalidateQueries({ queryKey: chatKeys.detail(chatId) })
      void queryClient.invalidateQueries({
        queryKey: chatKeys.messages(chatId),
      })
      if (currentUserId !== null) {
        void queryClient.invalidateQueries({
          queryKey: chatKeys.organizationChats(organizationId, currentUserId),
        })
      }
    },
  })
}

export function useRemoveChatMemberMutation(
  organizationId: number,
  chatId: number,
  currentUserId: number | null
): UseMutationResult<
  Result<void, RemoveChatMemberError>,
  never,
  RemoveChatMemberInput
> {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input) => removeChatMemberUseCase.execute(input),
    onSuccess: (result) => {
      if (!result.ok) {
        return
      }
      void queryClient.invalidateQueries({ queryKey: chatKeys.detail(chatId) })
      void queryClient.invalidateQueries({
        queryKey: chatKeys.messages(chatId),
      })
      if (currentUserId !== null) {
        void queryClient.invalidateQueries({
          queryKey: chatKeys.organizationChats(organizationId, currentUserId),
        })
      }
    },
  })
}

export function useOrganizationChatsRealtimeSync(
  organizationId: number,
  currentUserId: number | null
): void {
  const queryClient = useQueryClient()

  const topics = React.useMemo(
    () =>
      currentUserId !== null && currentUserId > 0
        ? [`/users/${currentUserId}/chats`]
        : [],
    [currentUserId]
  )

  useMercureSubscription<unknown>({
    topics,
    enabled: organizationId > 0 && currentUserId !== null,
    onMessage: (payload) => {
      if (currentUserId === null) {
        return
      }
      const mapped = ChatMapper.tryMapRealtimeChat(payload)
      if (!mapped || mapped.organizationId !== organizationId) {
        return
      }

      if (!isChatParticipant(mapped, currentUserId)) {
        queryClient.setQueryData<readonly Chat[]>(
          chatKeys.organizationChats(organizationId, currentUserId),
          (prev) => removeOrganizationChat(prev ?? [], mapped.id)
        )
        void queryClient.invalidateQueries({
          queryKey: chatKeys.detail(mapped.id),
        })
        void queryClient.invalidateQueries({
          queryKey: organizationKeys.recentChats(organizationId),
        })
        return
      }

      queryClient.setQueryData<readonly Chat[]>(
        chatKeys.organizationChats(organizationId, currentUserId),
        (prev) => upsertOrganizationChat(prev ?? [], mapped)
      )
      queryClient.setQueryData<Chat>(chatKeys.detail(mapped.id), mapped)
      void queryClient.invalidateQueries({
        queryKey: organizationKeys.recentChats(organizationId),
      })
    },
  })
}
