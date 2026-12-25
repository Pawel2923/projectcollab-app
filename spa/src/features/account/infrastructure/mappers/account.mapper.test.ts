import { describe, expect, it } from "vitest"
import {
  mapOAuthConnectionsDto,
  mapProfileImageResponseDto,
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

  it("maps optional imageVersion and imageUrl on updated account profile DTO", () => {
    const result = mapUpdatedAccountProfileDto({
      id: 42,
      email: "alice@example.com",
      username: "Alice",
      roles: ["ROLE_USER"],
      registeredAt: "2026-01-01T00:00:00Z",
      isVerified: true,
      emailChanged: false,
      imageVersion: "abcdef0123456789",
      imageUrl: "/core-api/users/42/image?v=abcdef0123456789",
    })

    expect(result.imageVersion).toBe("abcdef0123456789")
    expect(result.imageUrl).toBe("/core-api/users/42/image?v=abcdef0123456789")
  })

  it("maps profile image upload response DTO", () => {
    const result = mapProfileImageResponseDto({
      id: 7,
      imageVersion: "0123456789abcdef",
      imageUrl: "/core-api/users/7/image?v=0123456789abcdef",
    })

    expect(result).toEqual({
      id: 7,
      imageVersion: "0123456789abcdef",
      imageUrl: "/core-api/users/7/image?v=0123456789abcdef",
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
