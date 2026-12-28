import { describe, expect, it } from "vitest"
import type {
  ApiAcceptedOrganizationInvitationDto,
  ApiHydraCollectionDto,
  ApiOrganizationChatDto,
  ApiOrganizationDto,
  ApiOrganizationInvitationDto,
  ApiOrganizationInvitationPreviewDto,
  ApiOrganizationMemberDto,
  ApiOrganizationProjectDto,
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
      joinedAt: "2026-10-01T12:00:00.000Z",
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

  it("maps ApiOrganizationInvitationDto, preview DTO, and accepted DTO to frozen domain objects", () => {
    const inviteDto: ApiOrganizationInvitationDto = {
      "@id": "/core-api/organization_invitations/14",
      id: 14,
      organizationId: 9,
      code: "K7M4P9Q2R8W3",
      createdAt: "2026-11-28T12:00:00Z",
      expiresAt: "2026-11-29T14:00:00+02:00",
      maxUses: 5,
      usesCount: 1,
      isRevoked: false,
    }

    const mappedInvite = OrganizationMapper.toOrganizationInvitation(inviteDto)
    expect(mappedInvite).toEqual({
      id: 14,
      organizationId: 9,
      code: "K7M4P9Q2R8W3",
      createdAt: "2026-11-28T12:00:00Z",
      expiresAt: "2026-11-29T12:00:00.000Z",
      maxUses: 5,
      usesCount: 1,
      isRevoked: false,
    })
    expect(Object.isFrozen(mappedInvite)).toBe(true)

    const previewDto: ApiOrganizationInvitationPreviewDto = {
      code: "K7M4P9Q2R8W3",
      organizationId: 9,
      organizationName: "Acme",
      status: "valid",
      alreadyMember: false,
      isBlocked: false,
      expiresAt: "2026-11-29T14:00:00+02:00",
    }
    const mappedPreview =
      OrganizationMapper.toOrganizationInvitationPreview(previewDto)
    expect(mappedPreview).toEqual({
      code: "K7M4P9Q2R8W3",
      organizationId: 9,
      organizationName: "Acme",
      status: "valid",
      alreadyMember: false,
      isBlocked: false,
      expiresAt: "2026-11-29T12:00:00.000Z",
    })
    expect(Object.isFrozen(mappedPreview)).toBe(true)

    const acceptedDto: ApiAcceptedOrganizationInvitationDto = {
      organizationId: 9,
      organizationName: "Acme",
      membershipId: 77,
    }
    expect(
      OrganizationMapper.toAcceptedOrganizationInvitation(acceptedDto)
    ).toEqual({
      organizationId: 9,
      organizationName: "Acme",
      membershipId: 77,
    })
  })

  it("rejects naive or malformed timestamps on invitations and members", () => {
    expect(() =>
      OrganizationMapper.toOrganizationInvitation({
        id: 15,
        organizationId: 9,
        code: "K7M4P9Q2R8W3",
        createdAt: "2026-11-28T12:00:00",
        expiresAt: null,
        maxUses: null,
        usesCount: 0,
        isRevoked: false,
      })
    ).toThrow(/createdAt/i)

    expect(() =>
      OrganizationMapper.toOrganizationInvitation({
        id: 16,
        organizationId: 9,
        code: "K7M4P9Q2R8W3",
        createdAt: "2026-11-28T12:00:00Z",
        expiresAt: "2026-11-29 12:00:00",
        maxUses: null,
        usesCount: 0,
        isRevoked: false,
      })
    ).toThrow(/expiresAt/i)

    expect(() =>
      OrganizationMapper.toOrganizationInvitationPreview({
        code: "K7M4P9Q2R8W3",
        organizationId: 9,
        organizationName: "Acme",
        status: "valid",
        alreadyMember: false,
        isBlocked: false,
        expiresAt: "not-a-timestamp",
      })
    ).toThrow(/expiresAt/i)

    expect(() =>
      OrganizationMapper.toOrganizationMember({
        id: 57,
        organization: "/core-api/organizations/9",
        member: { id: 8, email: "x@example.com" },
        role: { value: "MEMBER" },
        isBlocked: false,
        joinedAt: "2026-10-01 12:00:00",
      })
    ).toThrow(/joinedAt/i)
  })

  it("maps ApiOrganizationProjectDto collection to OrganizationProjectsOverview with member counts", () => {
    const collection: ApiHydraCollectionDto<ApiOrganizationProjectDto> = {
      member: [
        {
          "@id": "/core-api/projects/1",
          id: 1,
          name: "Mobile App",
          projectMembers: [
            "/core-api/project_members/1",
            "/core-api/project_members/2",
          ],
          imageVersion: "abcdef0123456789",
          imageUrl: "/core-api/projects/1/image?v=abcdef0123456789",
        },
        {
          id: 2,
          name: "Backend API",
        },
      ],
      totalItems: 8,
    }

    const overview =
      OrganizationMapper.toOrganizationProjectsOverview(collection)
    expect(overview).toEqual({
      items: [
        {
          id: 1,
          name: "Mobile App",
          memberCount: 2,
          imageVersion: "abcdef0123456789",
          imageUrl: "/core-api/projects/1/image?v=abcdef0123456789",
        },
        { id: 2, name: "Backend API", memberCount: 0 },
      ],
      totalItems: 8,
    })
    expect(Object.isFrozen(overview.items)).toBe(true)
  })

  it("maps ApiOrganizationChatDto collection to OrganizationChatsOverview and normalizes chat type", () => {
    const collection: ApiHydraCollectionDto<ApiOrganizationChatDto> = {
      member: [
        {
          id: 10,
          name: "General",
          type: "general",
          lastMessageAt: "2026-11-28T10:00:00Z",
        },
        {
          id: 11,
          name: "Direct DM",
          type: "direct",
          lastMessageAt: null,
        },
        {
          id: 12,
          name: "Legacy Unknown",
          type: "custom_unknown",
          lastMessageAt: "not-a-timestamp",
        },
      ],
      totalItems: 3,
    }

    const overview = OrganizationMapper.toOrganizationChatsOverview(collection)
    expect(overview).toEqual({
      items: [
        {
          id: 10,
          name: "General",
          type: "general",
          lastMessageAt: "2026-11-28T10:00:00Z",
        },
        {
          id: 11,
          name: "Direct DM",
          type: "direct",
          lastMessageAt: undefined,
        },
        {
          id: 12,
          name: "Legacy Unknown",
          type: "general",
          lastMessageAt: undefined,
        },
      ],
      totalItems: 3,
    })
    expect(Object.isFrozen(overview.items)).toBe(true)
  })

  it("maps organization imageVersion and imageUrl on organization and invitation preview DTOs", () => {
    const org = OrganizationMapper.toOrganization({
      id: 42,
      name: "Acme",
      imageVersion: "0123456789abcdef",
      imageUrl: "/core-api/organizations/42/image?v=0123456789abcdef",
    })
    expect(org).toEqual({
      id: 42,
      name: "Acme",
      imageVersion: "0123456789abcdef",
      imageUrl: "/core-api/organizations/42/image?v=0123456789abcdef",
    })

    const preview = OrganizationMapper.toOrganizationInvitationPreview({
      code: "K7M4P9Q2R8W3",
      organizationId: 42,
      organizationName: "Acme",
      status: "valid",
      alreadyMember: false,
      isBlocked: false,
      expiresAt: null,
      imageVersion: "0123456789abcdef",
      imageUrl:
        "/core-api/organization_invitations/preview/K7M4P9Q2R8W3/image?v=0123456789abcdef",
    })
    expect(preview.organizationImageVersion).toBe("0123456789abcdef")
    expect(preview.organizationImageUrl).toBe(
      "/core-api/organization_invitations/preview/K7M4P9Q2R8W3/image?v=0123456789abcdef"
    )
  })
})
