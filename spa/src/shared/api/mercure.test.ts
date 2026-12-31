import { describe, expect, it, vi } from "vitest"
import {
  buildMercureUrl,
  computeMercureRetryDelayMs,
  subscribeToMercure,
  type MercureEventSourceLike,
} from "./mercure"

class MockEventSource implements MercureEventSourceLike {
  public readonly url: string
  public readonly withCredentials: boolean
  public onopen: ((event: Event) => void) | null = null
  public onmessage: ((event: MessageEvent<string>) => void) | null = null
  public onerror: ((event: Event) => void) | null = null
  public close = vi.fn()

  constructor(url: string, init?: { withCredentials?: boolean }) {
    this.url = url
    this.withCredentials = Boolean(init?.withCredentials)
  }

  public emitOpen(): void {
    this.onopen?.(new Event("open"))
  }

  public emitMessage(data: string): void {
    this.onmessage?.({ data } as MessageEvent<string>)
  }

  public emitError(): void {
    this.onerror?.(new Event("error"))
  }
}

describe("buildMercureUrl", () => {
  it("appends a single topic matcher to the default Mercure endpoint", () => {
    const url = buildMercureUrl(
      ["/organizations"],
      "https://localhost/.well-known/mercure"
    )
    expect(url).toBe(
      "https://localhost/.well-known/mercure?match=%2Forganizations"
    )
  })

  it("appends multiple topic matchers preserving order", () => {
    const url = buildMercureUrl(
      ["/organizations", "/organization_members?organizationId=5"],
      "https://localhost/.well-known/mercure"
    )
    expect(url).toBe(
      "https://localhost/.well-known/mercure?match=%2Forganizations&match=%2Forganization_members%3ForganizationId%3D5"
    )
  })

  it("resolves a relative baseUrl against the provided origin", () => {
    const url = buildMercureUrl(
      ["/organizations"],
      "/.well-known/mercure",
      "https://example.test"
    )
    expect(url).toBe(
      "https://example.test/.well-known/mercure?match=%2Forganizations"
    )
  })
})

describe("subscribeToMercure", () => {
  it("does not open EventSource when topics array is empty", () => {
    const factory = vi.fn()
    const unsubscribe = subscribeToMercure({
      topics: [],
      onMessage: vi.fn(),
      eventSourceFactory: factory,
    })

    expect(factory).not.toHaveBeenCalled()
    unsubscribe()
  })

  it("opens EventSource with credentials and parses valid JSON payloads", () => {
    const instances: MockEventSource[] = []
    const onMessage = vi.fn()

    const unsubscribe = subscribeToMercure<{ id: number; name: string }>({
      topics: ["/organizations"],
      baseUrl: "https://localhost/.well-known/mercure",
      onMessage,
      eventSourceFactory: (url, init) => {
        const instance = new MockEventSource(url, init)
        instances.push(instance)
        return instance
      },
    })

    expect(instances).toHaveLength(1)
    expect(instances[0]?.withCredentials).toBe(true)
    expect(instances[0]?.url).toBe(
      "https://localhost/.well-known/mercure?match=%2Forganizations"
    )

    instances[0]?.emitMessage(JSON.stringify({ id: 7, name: "Acme" }))
    expect(onMessage).toHaveBeenCalledTimes(1)
    expect(onMessage).toHaveBeenCalledWith({ id: 7, name: "Acme" })

    // Malformed JSON should be ignored without throwing
    instances[0]?.emitMessage("{not-valid-json")
    expect(onMessage).toHaveBeenCalledTimes(1)

    unsubscribe()
    expect(instances[0]?.close).toHaveBeenCalledTimes(1)
  })

  it("refreshes tokens at most once per disconnect cycle and retries up to maxRetries without refresh-token loops", async () => {
    vi.useFakeTimers()
    try {
      const instances: MockEventSource[] = []
      const refreshTokens = vi.fn().mockResolvedValue(true)
      const onError = vi.fn()

      const unsubscribe = subscribeToMercure({
        topics: ["/organizations"],
        baseUrl: "https://localhost/.well-known/mercure",
        maxRetries: 2,
        retryDelayMs: 50,
        refreshTokens,
        onMessage: vi.fn(),
        onError,
        eventSourceFactory: (url, init) => {
          const instance = new MockEventSource(url, init)
          instances.push(instance)
          return instance
        },
      })

      expect(instances).toHaveLength(1)

      // First error -> closes first instance, refreshes tokens once, schedules reconnect
      instances[0]?.emitError()
      expect(instances[0]?.close).toHaveBeenCalledTimes(1)
      await vi.runAllTimersAsync()

      expect(refreshTokens).toHaveBeenCalledTimes(1)
      expect(instances).toHaveLength(2)

      // Second error without ever opening -> retries with backoff WITHOUT refreshing tokens again
      instances[1]?.emitError()
      expect(instances[1]?.close).toHaveBeenCalledTimes(1)
      await vi.runAllTimersAsync()

      expect(refreshTokens).toHaveBeenCalledTimes(1)
      expect(instances).toHaveLength(3)

      // Third error -> maxRetries (2) exhausted -> stops cleanly, calls onError
      instances[2]?.emitError()
      await vi.runAllTimersAsync()

      expect(refreshTokens).toHaveBeenCalledTimes(1)
      expect(instances).toHaveLength(3)
      expect(onError).toHaveBeenCalledTimes(1)

      unsubscribe()
    } finally {
      vi.useRealTimers()
    }
  })

  it("stops retrying when refreshTokens returns false", async () => {
    vi.useFakeTimers()
    try {
      const instances: MockEventSource[] = []
      const refreshTokens = vi.fn().mockResolvedValue(false)
      const onError = vi.fn()

      const unsubscribe = subscribeToMercure({
        topics: ["/organizations"],
        baseUrl: "https://localhost/.well-known/mercure",
        maxRetries: 3,
        retryDelayMs: 50,
        refreshTokens,
        onMessage: vi.fn(),
        onError,
        eventSourceFactory: (url, init) => {
          const instance = new MockEventSource(url, init)
          instances.push(instance)
          return instance
        },
      })

      instances[0]?.emitError()
      await vi.runAllTimersAsync()

      expect(refreshTokens).toHaveBeenCalledTimes(1)
      expect(instances).toHaveLength(1)
      expect(onError).toHaveBeenCalledTimes(1)

      unsubscribe()
    } finally {
      vi.useRealTimers()
    }
  })

  it("cancels pending reconnect timer when unsubscribed", async () => {
    vi.useFakeTimers()
    try {
      const instances: MockEventSource[] = []
      const refreshTokens = vi.fn().mockResolvedValue(true)

      const unsubscribe = subscribeToMercure({
        topics: ["/organizations"],
        baseUrl: "https://localhost/.well-known/mercure",
        maxRetries: 3,
        retryDelayMs: 100,
        refreshTokens,
        onMessage: vi.fn(),
        eventSourceFactory: (url, init) => {
          const instance = new MockEventSource(url, init)
          instances.push(instance)
          return instance
        },
      })

      instances[0]?.emitError()
      await Promise.resolve()
      unsubscribe()
      await vi.runAllTimersAsync()

      expect(instances).toHaveLength(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it("computes exponential backoff with jitter capped at maxRetryDelayMs", () => {
    const midRandom = () => 0.5
    expect(computeMercureRetryDelayMs(1, 1000, 30_000, midRandom)).toBe(1000)
    expect(computeMercureRetryDelayMs(2, 1000, 30_000, midRandom)).toBe(2000)
    expect(computeMercureRetryDelayMs(3, 1000, 30_000, midRandom)).toBe(4000)
    expect(computeMercureRetryDelayMs(4, 1000, 30_000, midRandom)).toBe(8000)
    expect(computeMercureRetryDelayMs(5, 1000, 30_000, midRandom)).toBe(16_000)
    expect(computeMercureRetryDelayMs(6, 1000, 30_000, midRandom)).toBe(30_000)

    const low = computeMercureRetryDelayMs(3, 1000, 30_000, () => 0)
    const high = computeMercureRetryDelayMs(3, 1000, 30_000, () => 1)
    expect(low).toBeLessThan(4000)
    expect(high).toBeGreaterThan(4000)
    expect(high).toBeLessThanOrEqual(30_000)
  })

  it("resets retry count on open and on message", async () => {
    vi.useFakeTimers()
    try {
      const instances: MockEventSource[] = []
      const refreshTokens = vi.fn().mockResolvedValue(true)
      const onError = vi.fn()

      const unsubscribe = subscribeToMercure({
        topics: ["/users/1/organizations"],
        baseUrl: "https://localhost/.well-known/mercure",
        maxRetries: 1,
        retryDelayMs: 50,
        randomFn: () => 0.5,
        refreshTokens,
        onMessage: vi.fn(),
        onError,
        eventSourceFactory: (url, init) => {
          const instance = new MockEventSource(url, init)
          instances.push(instance)
          return instance
        },
      })

      // First failure uses the 1 retry allowed
      instances[0]?.emitError()
      await vi.runAllTimersAsync()
      expect(instances).toHaveLength(2)

      // Connection opens -> resets retry count to 0
      instances[1]?.emitOpen()

      // Another failure gets a fresh retry instead of exhausting immediately
      instances[1]?.emitError()
      await vi.runAllTimersAsync()
      expect(instances).toHaveLength(3)

      // Receiving a message also resets retry count to 0
      instances[2]?.emitMessage(JSON.stringify({ ok: true }))
      instances[2]?.emitError()
      await vi.runAllTimersAsync()
      expect(instances).toHaveLength(4)
      expect(onError).not.toHaveBeenCalled()

      unsubscribe()
    } finally {
      vi.useRealTimers()
    }
  })

  it("resumes connection automatically when browser online event fires", async () => {
    vi.useFakeTimers()
    try {
      const instances: MockEventSource[] = []
      const listeners = new Map<string, Set<EventListener>>()
      const windowTarget = {
        addEventListener: vi.fn((type: string, listener: EventListener) => {
          const set = listeners.get(type) ?? new Set()
          set.add(listener)
          listeners.set(type, set)
        }),
        removeEventListener: vi.fn((type: string, listener: EventListener) => {
          listeners.get(type)?.delete(listener)
        }),
      }
      const refreshTokens = vi
        .fn()
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce(true)
      const onError = vi.fn()

      const unsubscribe = subscribeToMercure({
        topics: ["/users/1/organizations"],
        baseUrl: "https://localhost/.well-known/mercure",
        maxRetries: 1,
        retryDelayMs: 50,
        randomFn: () => 0.5,
        refreshTokens,
        onMessage: vi.fn(),
        onError,
        windowTarget,
        eventSourceFactory: (url, init) => {
          const instance = new MockEventSource(url, init)
          instances.push(instance)
          return instance
        },
      })

      // Drop while offline -> refresh fails -> connection stays closed
      instances[0]?.emitError()
      await vi.runAllTimersAsync()
      expect(instances).toHaveLength(1)
      expect(onError).toHaveBeenCalledTimes(1)

      // Browser comes back online -> refreshes and reconnects
      for (const listener of listeners.get("online") ?? []) {
        listener(new Event("online"))
      }
      await vi.runAllTimersAsync()

      expect(refreshTokens).toHaveBeenCalledTimes(2)
      expect(instances).toHaveLength(2)

      unsubscribe()
      expect(windowTarget.removeEventListener).toHaveBeenCalledWith(
        "online",
        expect.any(Function)
      )
    } finally {
      vi.useRealTimers()
    }
  })
})
