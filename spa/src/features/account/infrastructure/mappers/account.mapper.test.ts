import { describe, expect, it } from "vitest"
import {
  mapOAuthConnectionsDto,
  mapUpdatedAccountProfileDto,
} from "./account.mapper"

describe("account.mapper", () => {
  it("maps updated account profile DTO including emailChanged flag", () => {
    const result = mapUpdatedAccountProfileDto({
      id: 42,
      email: "new@example.com",
      username: "Alice",
      roles: ["ROLE_USER"],
      registeredAt: "2026-01-01T00:00:00Z",
      isVerified: false,
      emailChanged: true,
    })

    expect(result).toEqual({
      id: 42,
      email: "new@example.com",
      username: "Alice",
      roles: ["ROLE_USER"],
      registeredAt: "2026-01-01T00:00:00Z",
      isVerified: false,
      emailChanged: true,
    })
  })

  it("maps OAuth connections DTO list safely", () => {
    const result = mapOAuthConnectionsDto({
      connections: [
        {
          provider: "google",
          providerEmail: "alice@gmail.com",
          lastSyncedAt: "2026-12-16T10:00:00Z",
          needsReauth: false,
        },
      ],
    })

    expect(result).toEqual([
      {
        provider: "google",
        providerEmail: "alice@gmail.com",
        lastSyncedAt: "2026-12-16T10:00:00Z",
        needsReauth: false,
      },
    ])
  })
})
