import { describe, it, expect } from "vitest"
import { UserMapper } from "./user.mapper"
import type { ApiUserDto } from "../dto/user-api.dto"

describe("UserMapper", () => {
  it("maps ApiUserDto to domain User model correctly", () => {
    const apiDto: ApiUserDto = {
      "@id": "/core-api/users/42",
      "@type": "User",
      "@context": "/contexts/User",
      id: 42,
      email: "test@example.com",
      roles: ["ROLE_USER", "ROLE_ADMIN"],
      username: "testuser",
      registeredAt: "2026-01-15T10:00:00Z",
      isVerified: true,
    }

    const domainUser = UserMapper.toDomain(apiDto)

    expect(domainUser).toEqual({
      id: 42,
      email: "test@example.com",
      roles: ["ROLE_USER", "ROLE_ADMIN"],
      username: "testuser",
      registeredAt: "2026-01-15T10:00:00Z",
      isVerified: true,
    })

    // Domain user must NOT contain Hydra JSON-LD metadata
    expect("@id" in domainUser).toBe(false)
    expect("@type" in domainUser).toBe(false)
    expect("@context" in domainUser).toBe(false)
  })

  it("handles null or undefined safely in toDomainOrNull", () => {
    expect(UserMapper.toDomainOrNull(null)).toBeNull()
    expect(UserMapper.toDomainOrNull(undefined)).toBeNull()
  })

  it("maps valid dto in toDomainOrNull", () => {
    const apiDto: ApiUserDto = {
      "@id": "/core-api/users/1",
      "@type": "User",
      id: 1,
      email: "user@example.com",
      roles: ["ROLE_USER"],
    }

    const domainUser = UserMapper.toDomainOrNull(apiDto)
    expect(domainUser).not.toBeNull()
    expect(domainUser?.id).toBe(1)
    expect(domainUser?.email).toBe("user@example.com")
  })

  it("normalizes offset registeredAt timestamps to UTC and drops invalid timestamps", () => {
    const withOffset: ApiUserDto = {
      "@id": "/core-api/users/2",
      "@type": "User",
      id: 2,
      email: "offset@example.com",
      roles: ["ROLE_USER"],
      registeredAt: "2026-11-30T14:00:00+01:00",
    }

    expect(UserMapper.toDomain(withOffset).registeredAt).toBe(
      "2026-11-30T13:00:00.000Z"
    )

    const withInvalid: ApiUserDto = {
      "@id": "/core-api/users/3",
      "@type": "User",
      id: 3,
      email: "invalid@example.com",
      roles: ["ROLE_USER"],
      registeredAt: "not-a-timestamp",
    }

    expect(UserMapper.toDomain(withInvalid).registeredAt).toBeUndefined()
  })

  it("maps optional imageVersion and imageUrl fields when present", () => {
    const withImage: ApiUserDto = {
      "@id": "/core-api/users/4",
      "@type": "User",
      id: 4,
      email: "avatar@example.com",
      roles: ["ROLE_USER"],
      imageVersion: "abcdef0123456789",
      imageUrl: "/core-api/users/4/image?v=abcdef0123456789",
    }

    const mapped = UserMapper.toDomain(withImage)
    expect(mapped.imageVersion).toBe("abcdef0123456789")
    expect(mapped.imageUrl).toBe("/core-api/users/4/image?v=abcdef0123456789")
  })

  it("maps optional hasPassword boolean when present", () => {
    const oauthOnlyDto: ApiUserDto = {
      "@id": "/core-api/users/5",
      "@type": "User",
      id: 5,
      email: "oauth@example.com",
      roles: ["ROLE_USER"],
      hasPassword: false,
    }

    expect(UserMapper.toDomain(oauthOnlyDto).hasPassword).toBe(false)
  })
})
