import type {
  InvitableUser,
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
  ApiHydraCollectionDto,
  ApiOrganizationChatDto,
  ApiOrganizationDto,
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

function normalizeChatType(rawType?: string): OrganizationChatType {
  if (typeof rawType === "string" && VALID_CHAT_TYPES.has(rawType)) {
    return rawType as OrganizationChatType
  }
  return "general"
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
  })
}

export class OrganizationMapper {
  public static toOrganization(dto: ApiOrganizationDto): Organization {
    return Object.freeze({
      id: dto.id,
      name: dto.name,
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
      joinedAt: dto.joinedAt,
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

  public static toInvitableUser(
    dto: ApiOrganizationUserSummaryDto
  ): InvitableUser {
    return Object.freeze({
      id: dto.id,
      email: dto.email,
      username: dto.username ?? undefined,
    })
  }

  public static toInvitableUsers(
    dto: ApiHydraCollectionDto<ApiOrganizationUserSummaryDto>
  ): readonly InvitableUser[] {
    return Object.freeze(
      extractCollectionItems(dto).map((item) =>
        OrganizationMapper.toInvitableUser(item)
      )
    )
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
    return Object.freeze({
      id: dto.id,
      name: dto.name,
      type: normalizeChatType(dto.type),
      lastMessageAt: dto.lastMessageAt ?? undefined,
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
