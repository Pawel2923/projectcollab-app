import * as React from "react"
import { subscribeToMercure } from "./mercure"

export interface UseMercureSubscriptionOptions<T = unknown> {
  readonly topics: readonly string[]
  readonly onMessage: (data: T) => void
  readonly onError?: (error?: Event) => void
  readonly enabled?: boolean
}

export function useMercureSubscription<T = unknown>({
  topics,
  onMessage,
  onError,
  enabled = true,
}: UseMercureSubscriptionOptions<T>): void {
  const onMessageRef = React.useRef(onMessage)
  const onErrorRef = React.useRef(onError)

  React.useEffect(() => {
    onMessageRef.current = onMessage
  }, [onMessage])

  React.useEffect(() => {
    onErrorRef.current = onError
  }, [onError])

  const topicsKey = JSON.stringify(topics)

  React.useEffect(() => {
    if (!enabled) {
      return
    }

    const parsedTopics = JSON.parse(topicsKey) as string[]
    if (parsedTopics.length === 0) {
      return
    }

    return subscribeToMercure<T>({
      topics: parsedTopics,
      onMessage: (data) => {
        onMessageRef.current(data)
      },
      onError: (error) => {
        onErrorRef.current?.(error)
      },
    })
  }, [enabled, topicsKey])
}
