import { describe, expect, it } from "vitest"
import type {
  ApiHydraCollectionDto,
  ApiOrganizationDto,
  ApiOrganizationMemberDto,
  ApiOrganizationUserSummaryDto,
} from "../dto/organization-api.dto"
import { OrganizationMapper } from "./organization.mapper"

describe("OrganizationMapper", () => {
  it("maps an ApiOrganizationDto to immutable domain Organization", () => {
    const dto: ApiOrganizationDto = {
      "@id": "/core-api/organizations/12",
      "@type": "Organization",
      id: 12,
      name: "Core Team",
    }

    const org = OrganizationMapper.toOrganization(dto)
    expect(org).toEqual({ id: 12, name: "Core Team" })
    expect(Object.isFrozen(org)).toBe(true)
  })

  it("maps modern API Platform collection (member/totalItems) to PaginatedOrganizations", () => {
    const collection: ApiHydraCollectionDto<ApiOrganizationDto> = {
      member: [
        { "@id": "/core-api/organizations/1", id: 1, name: "Alpha" },
        { "@id": "/core-api/organizations/2", id: 2, name: "Beta" },
      ],
      totalItems: 14,
    }

    const result = OrganizationMapper.toPaginatedOrganizations(
      collection,
      1,
      12
    )
    expect(result).toEqual({
      items: [
        { id: 1, name: "Alpha" },
        { id: 2, name: "Beta" },
      ],
      totalItems: 14,
      page: 1,
      itemsPerPage: 12,
    })
    expect(Object.isFrozen(result.items)).toBe(true)
  })

  it("maps legacy Hydra collection (hydra:member/hydra:totalItems) defensively", () => {
    const collection: ApiHydraCollectionDto<ApiOrganizationDto> = {
      "hydra:member": [{ id: 3, name: "Gamma" }],
      "hydra:totalItems": 1,
    }

    const result = OrganizationMapper.toPaginatedOrganizations(
      collection,
      1,
      12
    )
    expect(result.items).toEqual([{ id: 3, name: "Gamma" }])
    expect(result.totalItems).toBe(1)
  })

  it("maps ApiOrganizationMemberDto including IRI organizationId extraction and null username handling", () => {
    const dto: ApiOrganizationMemberDto = {
      "@id": "/core-api/organization_members/55",
      id: 55,
      organization: "/core-api/organizations/9",
      member: {
        "@id": "/core-api/users/7",
        id: 7,
        email: "dev@example.com",
        username: null,
      },
      role: { id: 1, value: "CREATOR" },
      isBlocked: false,
      invitedBy: {
        id: 2,
        email: "owner@example.com",
        username: "Owner",
      },
      joinedAt: "2026-10-01T12:00:00+00:00",
    }

    const mapped = OrganizationMapper.toOrganizationMember(dto)
    expect(mapped).toEqual({
      id: 55,
      organizationId: 9,
      member: {
        id: 7,
        email: "dev@example.com",
        username: undefined,
      },
      role: "CREATOR",
      isBlocked: false,
      invitedBy: {
        id: 2,
        email: "owner@example.com",
        username: "Owner",
      },
      joinedAt: "2026-10-01T12:00:00+00:00",
    })
  })

  it("normalizes unknown organization roles to null and extracts organizationId from object", () => {
    const dto: ApiOrganizationMemberDto = {
      id: 56,
      organization: { id: 15, "@id": "/core-api/organizations/15" },
      member: { id: 8, email: "x@example.com", username: "Xavier" },
      role: { value: "UNKNOWN_ROLE" },
      isBlocked: true,
      invitedBy: null,
      joinedAt: "2026-10-02T12:00:00+00:00",
    }

    const mapped = OrganizationMapper.toOrganizationMember(dto)
    expect(mapped.organizationId).toBe(15)
    expect(mapped.role).toBeNull()
    expect(mapped.invitedBy).toBeUndefined()
  })

  it("maps ApiOrganizationUserSummaryDto to InvitableUser", () => {
    const dto: ApiOrganizationUserSummaryDto = {
      "@id": "/core-api/users/99",
      id: 99,
      email: "guest@example.com",
      username: null,
    }

    expect(OrganizationMapper.toInvitableUser(dto)).toEqual({
      id: 99,
      email: "guest@example.com",
      username: undefined,
    })
  })
})
