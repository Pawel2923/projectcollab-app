import * as React from "react"
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query"
import { useUserContext } from "@/features/authentication"
import {
  buildUserChatMessagesTopic,
  useMercureSubscription,
} from "@/shared/api"
import type { Result } from "@/shared/result"
import { chatKeys } from "../../application/chat-keys"
import { deleteChatMessageUseCase } from "../../application/use-cases/delete-chat-message.use-case"
import { editChatMessageUseCase } from "../../application/use-cases/edit-chat-message.use-case"
import { getChatMessageUseCase } from "../../application/use-cases/get-chat-message.use-case"
import { listChatMessagesUseCase } from "../../application/use-cases/list-chat-messages.use-case"
import { sendChatMessageUseCase } from "../../application/use-cases/send-chat-message.use-case"
import type {
  ChatError,
  DeleteChatMessageError,
  EditChatMessageError,
  SendChatMessageError,
} from "../../domain/errors/chat-error"
import type {
  ChatMessage,
  InitialChatMessagesBatch,
} from "../../domain/models/chat"
import type {
  DeleteChatMessageCommand,
  EditChatMessageCommand,
  SendChatMessageCommand,
} from "../../domain/ports/chat-gateway.port"
import {
  collectUnresolvedParentIris,
  getStartOfLocalDayIso,
  prependOlderMessages,
  upsertChatMessage,
} from "../../domain/services/chat-messages"
import { ChatMapper } from "../../infrastructure/mappers/chat.mapper"

export function useChatInitialMessagesQuery(
  chatId: number | null
): UseQueryResult<InitialChatMessagesBatch, ChatError> {
  return useQuery({
    queryKey: chatKeys.messages(chatId ?? 0),
    enabled: chatId !== null,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (chatId === null) {
        throw new Error("Chat ID is required")
      }

      const result = await listChatMessagesUseCase.executeInitialToday(chatId)
      if (!result.ok) {
        throw result.error
      }

      return result.value
    },
  })
}

export interface ChatMessagesController {
  readonly messages: readonly ChatMessage[]
  readonly remainingOlderMessages: number
  readonly hasMore: boolean
  readonly isInitialLoading: boolean
  readonly isInitialError: boolean
  readonly initialError: ChatError | null
  readonly refetchInitial: () => Promise<unknown>
  readonly isLoadingOlder: boolean
  readonly loadOlderError: ChatError | null
  readonly loadOlderMessages: () => Promise<void>
  readonly parentMessagesByIri: ReadonlyMap<string, ChatMessage>
  readonly sendMessageMutation: UseMutationResult<
    Result<ChatMessage, SendChatMessageError>,
    never,
    SendChatMessageCommand
  >
  readonly editMessageMutation: UseMutationResult<
    Result<ChatMessage, EditChatMessageError>,
    never,
    EditChatMessageCommand
  >
  readonly deleteMessageMutation: UseMutationResult<
    Result<ChatMessage, DeleteChatMessageError>,
    never,
    DeleteChatMessageCommand
  >
}

export function useChatMessagesController(
  chatId: number | null
): ChatMessagesController {
  const queryClient = useQueryClient()
  const initialQuery = useChatInitialMessagesQuery(chatId)
  const activeBatch = initialQuery.data

  const [isLoadingOlder, setIsLoadingOlder] = React.useState(false)
  const [loadOlderError, setLoadOlderError] = React.useState<ChatError | null>(
    null
  )
  const [fetchedParents, setFetchedParents] = React.useState<
    ReadonlyMap<string, ChatMessage>
  >(() => new Map())

  const attemptedParentIrisRef = React.useRef<Set<string>>(new Set())

  const messages = React.useMemo(
    () => activeBatch?.messages ?? [],
    [activeBatch]
  )
  const remainingOlderMessages = activeBatch?.remainingOlderMessages ?? 0
  const oldestLoadedDateIso = activeBatch?.oldestLoadedDateIso ?? null

  const updateBatchCache = React.useCallback(
    (
      updater: (current: InitialChatMessagesBatch) => InitialChatMessagesBatch
    ) => {
      if (chatId === null) {
        return
      }

      queryClient.setQueryData<InitialChatMessagesBatch>(
        chatKeys.messages(chatId),
        (prev) => {
          const base: InitialChatMessagesBatch = prev ?? {
            messages: [],
            remainingOlderMessages: 0,
            oldestLoadedDateIso: getStartOfLocalDayIso(new Date()),
          }
          return updater(base)
        }
      )
    },
    [chatId, queryClient]
  )

  const applyUpsertMessage = React.useCallback(
    (incoming: ChatMessage) => {
      updateBatchCache((current) => ({
        ...current,
        messages: upsertChatMessage(current.messages, incoming),
      }))
    },
    [updateBatchCache]
  )

  const userId = useUserContext()?.user?.id ?? null

  const mercureTopics = React.useMemo(
    () =>
      chatId !== null && userId !== null && userId > 0
        ? [buildUserChatMessagesTopic(userId, chatId)]
        : [],
    [chatId, userId]
  )

  useMercureSubscription<unknown>({
    topics: mercureTopics,
    enabled: chatId !== null && userId !== null && userId > 0,
    onMessage: (payload) => {
      const mapped = ChatMapper.tryMapRealtimeMessage(payload)
      if (!mapped) {
        return
      }
      if (chatId !== null && !mapped.chatIri.endsWith(`/chats/${chatId}`)) {
        return
      }
      applyUpsertMessage(mapped)
    },
  })

  React.useEffect(() => {
    const unresolvedIris = collectUnresolvedParentIris(
      messages,
      attemptedParentIrisRef.current
    )
    if (unresolvedIris.length === 0) {
      return
    }

    for (const iri of unresolvedIris) {
      attemptedParentIrisRef.current.add(iri)
    }

    let isCancelled = false

    void Promise.all(
      unresolvedIris.map((iri) => getChatMessageUseCase.execute(iri))
    ).then((results) => {
      if (isCancelled) {
        return
      }

      const resolved: ChatMessage[] = []
      for (const result of results) {
        if (result.ok) {
          resolved.push(result.value)
        }
      }

      if (resolved.length === 0) {
        return
      }

      setFetchedParents((prev) => {
        const next = new Map(prev)
        for (const msg of resolved) {
          next.set(msg.iri, msg)
        }
        return next
      })
    })

    return () => {
      isCancelled = true
    }
  }, [messages])

  const parentMessagesByIri = React.useMemo(() => {
    const combined = new Map<string, ChatMessage>(fetchedParents)
    for (const message of messages) {
      combined.set(message.iri, message)
    }
    return combined
  }, [fetchedParents, messages])

  const loadOlderMessages = React.useCallback(async () => {
    if (
      chatId === null ||
      oldestLoadedDateIso === null ||
      isLoadingOlder ||
      remainingOlderMessages <= 0
    ) {
      return
    }

    setIsLoadingOlder(true)
    setLoadOlderError(null)
    try {
      const result = await listChatMessagesUseCase.executeOlderDay(
        chatId,
        oldestLoadedDateIso
      )

      if (!result.ok) {
        setLoadOlderError(result.error)
        return
      }

      updateBatchCache((current) => ({
        messages: prependOlderMessages(current.messages, result.value.messages),
        remainingOlderMessages: result.value.remainingOlderMessages,
        oldestLoadedDateIso: result.value.oldestLoadedDateIso,
      }))
    } finally {
      setIsLoadingOlder(false)
    }
  }, [
    chatId,
    oldestLoadedDateIso,
    isLoadingOlder,
    remainingOlderMessages,
    updateBatchCache,
  ])

  const sendMessageMutation = useMutation<
    Result<ChatMessage, SendChatMessageError>,
    never,
    SendChatMessageCommand
  >({
    mutationFn: (command) => sendChatMessageUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        applyUpsertMessage(result.value)
      }
    },
  })

  const editMessageMutation = useMutation<
    Result<ChatMessage, EditChatMessageError>,
    never,
    EditChatMessageCommand
  >({
    mutationFn: (command) => editChatMessageUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        applyUpsertMessage(result.value)
      }
    },
  })

  const deleteMessageMutation = useMutation<
    Result<ChatMessage, DeleteChatMessageError>,
    never,
    DeleteChatMessageCommand
  >({
    mutationFn: (command) => deleteChatMessageUseCase.execute(command),
    onSuccess: (result) => {
      if (result.ok) {
        applyUpsertMessage(result.value)
      }
    },
  })

  return {
    messages,
    remainingOlderMessages,
    hasMore: remainingOlderMessages > 0,
    isInitialLoading: initialQuery.isLoading,
    isInitialError: initialQuery.isError,
    initialError: initialQuery.error ?? null,
    refetchInitial: () => initialQuery.refetch(),
    isLoadingOlder,
    loadOlderError,
    loadOlderMessages,
    parentMessagesByIri,
    sendMessageMutation,
    editMessageMutation,
    deleteMessageMutation,
  }
}
