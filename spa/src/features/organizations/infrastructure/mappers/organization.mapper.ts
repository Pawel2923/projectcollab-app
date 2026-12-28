import {
  asOptionalUtcIsoString,
  toUtcIsoString,
  type UtcIsoString,
} from "@/shared/datetime"
import type {
  Organization,
  OrganizationChatSummary,
  OrganizationChatsOverview,
  OrganizationChatType,
  OrganizationMember,
  OrganizationMemberUser,
  OrganizationProjectsOverview,
  OrganizationProjectSummary,
  OrganizationRoleValue,
  PaginatedOrganizations,
} from "../../domain/models/organization"
import type {
  AcceptedOrganizationInvitation,
  OrganizationInvitation,
  OrganizationInvitationPreview,
  OrganizationInvitationStatus,
} from "../../domain/models/organization-invitation"
import type {
  ApiAcceptedOrganizationInvitationDto,
  ApiHydraCollectionDto,
  ApiOrganizationChatDto,
  ApiOrganizationDto,
  ApiOrganizationInvitationDto,
  ApiOrganizationInvitationPreviewDto,
  ApiOrganizationMemberDto,
  ApiOrganizationProjectDto,
  ApiOrganizationUserSummaryDto,
} from "../dto/organization-api.dto"

const VALID_ROLES: ReadonlySet<string> = new Set<OrganizationRoleValue>([
  "CREATOR",
  "ADMIN",
  "MEMBER",
])

const VALID_CHAT_TYPES: ReadonlySet<string> = new Set<OrganizationChatType>([
  "general",
  "direct",
  "group",
])

const VALID_INVITATION_STATUSES: ReadonlySet<string> =
  new Set<OrganizationInvitationStatus>([
    "valid",
    "expired",
    "revoked",
    "max_uses_reached",
  ])

function normalizeChatType(rawType?: string): OrganizationChatType {
  if (typeof rawType === "string" && VALID_CHAT_TYPES.has(rawType)) {
    return rawType as OrganizationChatType
  }
  return "general"
}

function normalizeInvitationStatus(
  rawStatus?: string
): OrganizationInvitationStatus {
  if (
    typeof rawStatus === "string" &&
    VALID_INVITATION_STATUSES.has(rawStatus)
  ) {
    return rawStatus as OrganizationInvitationStatus
  }
  return "expired"
}

function extractCollectionItems<T>(
  dto: ApiHydraCollectionDto<T>
): readonly T[] {
  if (Array.isArray(dto.member)) {
    return dto.member
  }
  if (Array.isArray(dto["hydra:member"])) {
    return dto["hydra:member"]
  }
  return []
}

function extractTotalItems<T>(
  dto: ApiHydraCollectionDto<T>,
  fallbackLength: number
): number {
  if (typeof dto.totalItems === "number") {
    return dto.totalItems
  }
  if (typeof dto["hydra:totalItems"] === "number") {
    return dto["hydra:totalItems"]
  }
  return fallbackLength
}

function parseOrganizationId(
  organization: ApiOrganizationMemberDto["organization"]
): number {
  if (typeof organization === "string") {
    const match = organization.match(/\/(\d+)(?:\/)?$/)
    if (match?.[1]) {
      return Number.parseInt(match[1], 10)
    }
    return 0
  }

  if (typeof organization.id === "number") {
    return organization.id
  }

  if (typeof organization["@id"] === "string") {
    const match = organization["@id"].match(/\/(\d+)(?:\/)?$/)
    if (match?.[1]) {
      return Number.parseInt(match[1], 10)
    }
  }

  return 0
}

function normalizeRoleValue(
  role: ApiOrganizationMemberDto["role"]
): OrganizationRoleValue | null {
  const raw = role?.value
  if (typeof raw === "string" && VALID_ROLES.has(raw)) {
    return raw as OrganizationRoleValue
  }
  return null
}

function mapMemberUser(
  dto: ApiOrganizationUserSummaryDto
): OrganizationMemberUser {
  return Object.freeze({
    id: dto.id,
    email: dto.email,
    username: dto.username ?? undefined,
    ...(dto.imageVersion !== undefined
      ? { imageVersion: dto.imageVersion }
      : {}),
    ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
  })
}

function requireUtcIsoString(raw: string, fieldName: string): UtcIsoString {
  const normalized = toUtcIsoString(raw)
  if (!normalized.ok) {
    throw new Error(
      `Invalid UTC ISO-8601 timestamp for "${fieldName}": ${normalized.error.message}`
    )
  }

  return normalized.value
}

function nullableUtcIsoString(
  raw: string | null | undefined,
  fieldName: string
): UtcIsoString | null {
  if (raw === null || raw === undefined || raw.trim() === "") {
    return null
  }

  return requireUtcIsoString(raw, fieldName)
}

export class OrganizationMapper {
  public static toOrganization(dto: ApiOrganizationDto): Organization {
    return Object.freeze({
      id: dto.id,
      name: dto.name,
      ...(dto.imageVersion !== undefined
        ? { imageVersion: dto.imageVersion }
        : {}),
      ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
    })
  }

  public static toPaginatedOrganizations(
    dto: ApiHydraCollectionDto<ApiOrganizationDto>,
    page: number,
    itemsPerPage: number
  ): PaginatedOrganizations {
    const rawItems = extractCollectionItems(dto)
    const items = Object.freeze(
      rawItems.map((item) => OrganizationMapper.toOrganization(item))
    )

    return Object.freeze({
      items,
      totalItems: extractTotalItems(dto, items.length),
      page,
      itemsPerPage,
    })
  }

  public static toOrganizationMember(
    dto: ApiOrganizationMemberDto
  ): OrganizationMember {
    return Object.freeze({
      id: dto.id,
      organizationId: parseOrganizationId(dto.organization),
      member: mapMemberUser(dto.member),
      role: normalizeRoleValue(dto.role),
      isBlocked: Boolean(dto.isBlocked),
      invitedBy: dto.invitedBy ? mapMemberUser(dto.invitedBy) : undefined,
      joinedAt: requireUtcIsoString(dto.joinedAt, "joinedAt"),
    })
  }

  public static toOrganizationMembers(
    dto: ApiHydraCollectionDto<ApiOrganizationMemberDto>
  ): readonly OrganizationMember[] {
    return Object.freeze(
      extractCollectionItems(dto).map((item) =>
        OrganizationMapper.toOrganizationMember(item)
      )
    )
  }

  public static toOrganizationInvitation(
    dto: ApiOrganizationInvitationDto
  ): OrganizationInvitation {
    return Object.freeze({
      id: dto.id,
      organizationId: dto.organizationId,
      code: dto.code,
      createdAt: requireUtcIsoString(dto.createdAt, "createdAt"),
      expiresAt: nullableUtcIsoString(dto.expiresAt, "expiresAt"),
      maxUses: typeof dto.maxUses === "number" ? dto.maxUses : null,
      usesCount: dto.usesCount,
      isRevoked: Boolean(dto.isRevoked),
    })
  }

  public static toOrganizationInvitations(
    dto: ApiHydraCollectionDto<ApiOrganizationInvitationDto>
  ): readonly OrganizationInvitation[] {
    return Object.freeze(
      extractCollectionItems(dto).map((item) =>
        OrganizationMapper.toOrganizationInvitation(item)
      )
    )
  }

  public static toOrganizationInvitationPreview(
    dto: ApiOrganizationInvitationPreviewDto
  ): OrganizationInvitationPreview {
    return Object.freeze({
      code: dto.code,
      organizationId: dto.organizationId,
      organizationName: dto.organizationName,
      status: normalizeInvitationStatus(dto.status),
      alreadyMember: Boolean(dto.alreadyMember),
      isBlocked: Boolean(dto.isBlocked),
      expiresAt: nullableUtcIsoString(dto.expiresAt, "expiresAt"),
      ...(dto.imageVersion !== undefined
        ? { organizationImageVersion: dto.imageVersion }
        : {}),
      ...(dto.imageUrl !== undefined
        ? { organizationImageUrl: dto.imageUrl }
        : {}),
    })
  }

  public static toAcceptedOrganizationInvitation(
    dto: ApiAcceptedOrganizationInvitationDto
  ): AcceptedOrganizationInvitation {
    return Object.freeze({
      organizationId: dto.organizationId,
      organizationName: dto.organizationName,
      membershipId: dto.membershipId,
    })
  }

  public static toOrganizationProjectSummary(
    dto: ApiOrganizationProjectDto
  ): OrganizationProjectSummary {
    return Object.freeze({
      id: dto.id,
      name: dto.name,
      memberCount: Array.isArray(dto.projectMembers)
        ? dto.projectMembers.length
        : 0,
      ...(dto.imageVersion !== undefined
        ? { imageVersion: dto.imageVersion }
        : {}),
      ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
    })
  }

  public static toOrganizationProjectsOverview(
    dto: ApiHydraCollectionDto<ApiOrganizationProjectDto>
  ): OrganizationProjectsOverview {
    const items = Object.freeze(
      extractCollectionItems(dto).map((item) =>
        OrganizationMapper.toOrganizationProjectSummary(item)
      )
    )

    return Object.freeze({
      items,
      totalItems: extractTotalItems(dto, items.length),
    })
  }

  public static toOrganizationChatSummary(
    dto: ApiOrganizationChatDto
  ): OrganizationChatSummary {
    const participants: OrganizationMemberUser[] = []
    if (Array.isArray(dto.chatMembers)) {
      for (const item of dto.chatMembers) {
        if (
          typeof item === "object" &&
          item !== null &&
          item.member !== null &&
          item.member !== undefined
        ) {
          participants.push(mapMemberUser(item.member))
        }
      }
    }

    return Object.freeze({
      id: dto.id,
      name: dto.name,
      type: normalizeChatType(dto.type),
      lastMessageAt: asOptionalUtcIsoString(dto.lastMessageAt),
      ...(participants.length > 0
        ? { participants: Object.freeze(participants) }
        : {}),
    })
  }

  public static toOrganizationChatsOverview(
    dto: ApiHydraCollectionDto<ApiOrganizationChatDto>
  ): OrganizationChatsOverview {
    const items = Object.freeze(
      extractCollectionItems(dto).map((item) =>
        OrganizationMapper.toOrganizationChatSummary(item)
      )
    )

    return Object.freeze({
      items,
      totalItems: extractTotalItems(dto, items.length),
    })
  }
}
