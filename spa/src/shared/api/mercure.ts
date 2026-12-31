import { refreshTokens as defaultRefreshTokens } from "./api-client"

export interface MercureEventSourceLike {
  onopen?: ((event: Event) => void) | null
  onmessage: ((event: MessageEvent<string>) => void) | null
  onerror: ((event: Event) => void) | null
  close(): void
}

export type MercureEventSourceFactory = (
  url: string,
  init: { readonly withCredentials: boolean }
) => MercureEventSourceLike

export interface MercureOnlineEventTarget {
  addEventListener(type: "online", listener: EventListener): void
  removeEventListener(type: "online", listener: EventListener): void
}

export interface SubscribeToMercureOptions<T = unknown> {
  readonly topics: readonly string[]
  readonly onMessage: (data: T) => void
  readonly onError?: (error?: Event) => void
  readonly baseUrl?: string
  readonly origin?: string
  readonly maxRetries?: number
  readonly retryDelayMs?: number
  readonly maxRetryDelayMs?: number
  readonly randomFn?: () => number
  readonly refreshTokens?: () => Promise<boolean>
  readonly eventSourceFactory?: MercureEventSourceFactory
  readonly windowTarget?: MercureOnlineEventTarget | null
}

const DEFAULT_MERCURE_PATH = "/.well-known/mercure"
const DEFAULT_MAX_RETRIES = 6
const DEFAULT_RETRY_DELAY_MS = 1000
const DEFAULT_MAX_RETRY_DELAY_MS = 30_000
const JITTER_RATIO = 0.25

/**
 * Computes an exponential backoff delay (`1s -> 2s -> 4s -> 8s -> 16s -> max 30s`)
 * with bounded symmetric jitter so reconnecting clients do not synchronize.
 */
export function computeMercureRetryDelayMs(
  attempt: number,
  baseDelayMs = DEFAULT_RETRY_DELAY_MS,
  maxDelayMs = DEFAULT_MAX_RETRY_DELAY_MS,
  randomFn: () => number = Math.random
): number {
  const safeAttempt = Math.max(1, attempt)
  const exponentialDelay = Math.min(
    maxDelayMs,
    baseDelayMs * 2 ** (safeAttempt - 1)
  )
  const clampedRandom = Math.min(1, Math.max(0, randomFn()))
  const jitterMultiplier = 1 + (clampedRandom * 2 - 1) * JITTER_RATIO
  return Math.min(
    maxDelayMs,
    Math.max(0, Math.round(exponentialDelay * jitterMultiplier))
  )
}

function resolveMercureBaseUrl(baseUrl?: string): string {
  if (baseUrl) {
    return baseUrl
  }

  const envUrl =
    typeof import.meta !== "undefined" &&
    import.meta.env &&
    typeof import.meta.env.VITE_MERCURE_URL === "string"
      ? import.meta.env.VITE_MERCURE_URL.trim()
      : ""

  return envUrl || DEFAULT_MERCURE_PATH
}

function resolveOrigin(origin?: string): string {
  if (origin) {
    return origin
  }
  if (typeof window !== "undefined" && window.location?.origin) {
    return window.location.origin
  }
  return "http://localhost"
}

export function buildMercureUrl(
  topics: readonly string[],
  baseUrl?: string,
  origin?: string
): string {
  const resolvedBase = resolveMercureBaseUrl(baseUrl)
  const url =
    resolvedBase.startsWith("http://") || resolvedBase.startsWith("https://")
      ? new URL(resolvedBase)
      : new URL(resolvedBase, resolveOrigin(origin))

  for (const topic of topics) {
    url.searchParams.append("match", topic)
  }

  return url.toString()
}

function defaultEventSourceFactory(
  url: string,
  init: { readonly withCredentials: boolean }
): MercureEventSourceLike {
  return new EventSource(url, { withCredentials: init.withCredentials })
}

export function subscribeToMercure<T = unknown>(
  options: SubscribeToMercureOptions<T>
): () => void {
  const {
    topics,
    onMessage,
    onError,
    baseUrl,
    origin,
    maxRetries = DEFAULT_MAX_RETRIES,
    retryDelayMs = DEFAULT_RETRY_DELAY_MS,
    maxRetryDelayMs = DEFAULT_MAX_RETRY_DELAY_MS,
    randomFn = Math.random,
    refreshTokens = defaultRefreshTokens,
    eventSourceFactory,
    windowTarget = typeof window !== "undefined" ? window : null,
  } = options

  if (topics.length === 0) {
    return () => {}
  }

  const factory =
    eventSourceFactory ??
    (typeof EventSource !== "undefined" ? defaultEventSourceFactory : null)

  if (!factory) {
    return () => {}
  }

  const url = buildMercureUrl(topics, baseUrl, origin)
  let currentSource: MercureEventSourceLike | null = null
  let retryTimeout: ReturnType<typeof setTimeout> | null = null
  let retryCount = 0
  let hasRefreshedSinceOpen = false
  let closed = false
  let recoveringFromOnline = false

  const clearRetryTimer = () => {
    if (retryTimeout !== null) {
      clearTimeout(retryTimeout)
      retryTimeout = null
    }
  }

  const closeCurrentSource = () => {
    if (currentSource) {
      currentSource.onopen = null
      currentSource.onmessage = null
      currentSource.onerror = null
      currentSource.close()
      currentSource = null
    }
  }

  const connect = () => {
    if (closed) {
      return
    }

    const source = factory(url, { withCredentials: true })
    currentSource = source

    source.onopen = () => {
      if (closed) {
        return
      }
      retryCount = 0
      hasRefreshedSinceOpen = false
    }

    source.onmessage = (event: MessageEvent<string>) => {
      if (closed) {
        return
      }
      retryCount = 0
      hasRefreshedSinceOpen = false
      try {
        const parsed = JSON.parse(event.data) as T
        onMessage(parsed)
      } catch {
        // Ignore non-JSON or malformed Mercure frames safely
      }
    }

    source.onerror = (event: Event) => {
      if (closed) {
        return
      }

      closeCurrentSource()

      if (retryCount >= maxRetries) {
        onError?.(event)
        return
      }

      retryCount += 1
      const delayMs = computeMercureRetryDelayMs(
        retryCount,
        retryDelayMs,
        maxRetryDelayMs,
        randomFn
      )

      if (hasRefreshedSinceOpen) {
        clearRetryTimer()
        retryTimeout = setTimeout(() => {
          retryTimeout = null
          connect()
        }, delayMs)
        return
      }

      hasRefreshedSinceOpen = true
      void refreshTokens()
        .then((refreshed) => {
          if (closed) {
            return
          }

          if (!refreshed) {
            onError?.(event)
            return
          }

          clearRetryTimer()
          retryTimeout = setTimeout(() => {
            retryTimeout = null
            connect()
          }, delayMs)
        })
        .catch(() => {
          if (!closed) {
            onError?.(event)
          }
        })
    }
  }

  const handleOnline: EventListener = () => {
    if (closed || currentSource !== null || recoveringFromOnline) {
      return
    }

    recoveringFromOnline = true
    retryCount = 0
    hasRefreshedSinceOpen = false
    clearRetryTimer()

    void refreshTokens()
      .then((refreshed) => {
        if (closed || !refreshed || currentSource !== null) {
          return
        }
        connect()
      })
      .catch(() => {
        // Best-effort recovery; next online event or navigation will retry
      })
      .finally(() => {
        recoveringFromOnline = false
      })
  }

  if (windowTarget && typeof windowTarget.addEventListener === "function") {
    windowTarget.addEventListener("online", handleOnline)
  }

  connect()

  return () => {
    closed = true
    clearRetryTimer()
    closeCurrentSource()
    if (
      windowTarget &&
      typeof windowTarget.removeEventListener === "function"
    ) {
      windowTarget.removeEventListener("online", handleOnline)
    }
  }
}
