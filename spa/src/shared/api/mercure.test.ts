import { describe, expect, it, vi } from "vitest"
import {
  buildMercureUrl,
  subscribeToMercure,
  type MercureEventSourceLike,
} from "./mercure"

class MockEventSource implements MercureEventSourceLike {
  public readonly url: string
  public readonly withCredentials: boolean
  public onmessage: ((event: MessageEvent<string>) => void) | null = null
  public onerror: ((event: Event) => void) | null = null
  public close = vi.fn()

  constructor(url: string, init?: { withCredentials?: boolean }) {
    this.url = url
    this.withCredentials = Boolean(init?.withCredentials)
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

  it("attempts silent token refresh and reconnects up to maxRetries without redirecting", async () => {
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

      // First error -> closes first instance, refreshes tokens, schedules reconnect
      instances[0]?.emitError()
      expect(instances[0]?.close).toHaveBeenCalledTimes(1)
      await vi.runAllTimersAsync()

      expect(refreshTokens).toHaveBeenCalledTimes(1)
      expect(instances).toHaveLength(2)

      // Second error -> closes second instance, refreshes tokens, schedules reconnect
      instances[1]?.emitError()
      expect(instances[1]?.close).toHaveBeenCalledTimes(1)
      await vi.runAllTimersAsync()

      expect(refreshTokens).toHaveBeenCalledTimes(2)
      expect(instances).toHaveLength(3)

      // Third error -> maxRetries (2) exhausted -> stops cleanly, calls onError
      instances[2]?.emitError()
      await vi.runAllTimersAsync()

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
})
