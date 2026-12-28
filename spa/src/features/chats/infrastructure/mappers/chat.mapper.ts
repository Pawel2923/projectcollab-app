import {
  asOptionalUtcIsoString,
  toUtcIsoString,
  type UtcIsoString,
} from "@/shared/datetime"
import type {
  Chat,
  ChatMember,
  ChatMessage,
  ChatRoleValue,
  ChatSystemMessageKind,
  ChatSystemMessageMetadata,
  ChatType,
  ChatUserSummary,
} from "../../domain/models/chat"
import type {
  ApiChatDto,
  ApiChatMemberDto,
  ApiChatMessageDto,
  ApiChatMessageParentDto,
  ApiChatOrganizationRefDto,
  ApiChatProjectRefDto,
  ApiChatUserDto,
  ApiHydraCollectionDto,
} from "../dto/chat-api.dto"

const VALID_CHAT_TYPES: ReadonlySet<string> = new Set<ChatType>([
  "general",
  "direct",
  "group",
])

const VALID_CHAT_ROLES: ReadonlySet<string> = new Set<ChatRoleValue>([
  "CREATOR",
  "ADMIN",
  "MODERATOR",
  "MEMBER",
])

const VALID_SYSTEM_MESSAGE_KINDS: ReadonlySet<string> =
  new Set<ChatSystemMessageKind>(["member_joined", "member_removed"])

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

function normalizeChatType(rawType?: string): ChatType {
  if (typeof rawType === "string" && VALID_CHAT_TYPES.has(rawType)) {
    return rawType as ChatType
  }
  return "general"
}

function normalizeChatRole(
  role: ApiChatMemberDto["role"]
): ChatRoleValue | null {
  const raw = role?.value
  if (typeof raw === "string" && VALID_CHAT_ROLES.has(raw)) {
    return raw as ChatRoleValue
  }
  return null
}

function mapUserSummary(dto: ApiChatUserDto): ChatUserSummary {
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

function normalizeParentIri(parent?: ApiChatMessageParentDto): string | null {
  if (typeof parent === "string") {
    const trimmed = parent.trim()
    return trimmed.length > 0 ? trimmed : null
  }
  if (
    parent !== null &&
    parent !== undefined &&
    typeof parent === "object" &&
    typeof parent["@id"] === "string"
  ) {
    const trimmed = parent["@id"].trim()
    return trimmed.length > 0 ? trimmed : null
  }
  return null
}

function mapMessageSender(
  sender: ApiChatMessageDto["sender"],
  senderUser?: ApiChatMessageDto["senderUser"]
): ChatUserSummary | null {
  if (
    sender !== null &&
    sender !== undefined &&
    typeof sender === "object" &&
    sender.member !== null &&
    sender.member !== undefined
  ) {
    return mapUserSummary(sender.member)
  }
  if (
    senderUser !== null &&
    senderUser !== undefined &&
    typeof senderUser === "object" &&
    typeof senderUser.id === "number" &&
    typeof senderUser.email === "string"
  ) {
    return mapUserSummary(senderUser)
  }
  return null
}

function mapSystemMessage(
  dto: ApiChatMessageDto
): ChatSystemMessageMetadata | null {
  if (
    typeof dto.systemType !== "string" ||
    !VALID_SYSTEM_MESSAGE_KINDS.has(dto.systemType)
  ) {
    return null
  }

  const username =
    typeof dto.systemPayload?.username === "string"
      ? dto.systemPayload.username.trim()
      : ""
  const email =
    typeof dto.systemPayload?.email === "string"
      ? dto.systemPayload.email.trim()
      : ""
  const targetDisplayName = username || email

  if (!targetDisplayName) {
    return null
  }

  return Object.freeze({
    kind: dto.systemType as ChatSystemMessageKind,
    targetDisplayName,
  })
}

function isExpandedChatMemberDto(
  item: ApiChatMemberDto | string
): item is ApiChatMemberDto {
  return (
    typeof item === "object" &&
    item !== null &&
    typeof item.member === "object" &&
    item.member !== null &&
    typeof item.member.id === "number" &&
    typeof item.member.email === "string"
  )
}

function extractOrganizationRef(organization?: ApiChatOrganizationRefDto): {
  readonly id: number
  readonly iri: string
} {
  if (typeof organization === "string") {
    const match = organization.match(/\/(\d+)(?:\/)?$/)
    const id = match?.[1] ? Number.parseInt(match[1], 10) : 0
    return { id: Number.isSafeInteger(id) ? id : 0, iri: organization }
  }

  if (organization && typeof organization === "object") {
    const iri = organization["@id"] ?? ""
    if (typeof organization.id === "number" && organization.id > 0) {
      return {
        id: organization.id,
        iri: iri || `/core-api/organizations/${organization.id}`,
      }
    }
    const match = iri.match(/\/(\d+)(?:\/)?$/)
    const id = match?.[1] ? Number.parseInt(match[1], 10) : 0
    return { id: Number.isSafeInteger(id) ? id : 0, iri }
  }

  return { id: 0, iri: "" }
}

function extractProjectIdFromRef(ref?: ApiChatProjectRefDto): number | null {
  if (!ref) {
    return null
  }
  if (typeof ref === "string") {
    const match = ref.match(/\/(\d+)(?:\/)?$/)
    const id = match?.[1] ? Number.parseInt(match[1], 10) : 0
    return Number.isSafeInteger(id) && id > 0 ? id : null
  }
  if (
    typeof ref.id === "number" &&
    Number.isSafeInteger(ref.id) &&
    ref.id > 0
  ) {
    return ref.id
  }
  if (typeof ref["@id"] === "string") {
    const match = ref["@id"].match(/\/(\d+)(?:\/)?$/)
    const id = match?.[1] ? Number.parseInt(match[1], 10) : 0
    return Number.isSafeInteger(id) && id > 0 ? id : null
  }
  return null
}

function extractLinkedProjectId(dto: ApiChatDto): number | null {
  const directProject = extractProjectIdFromRef(dto.project)
  if (directProject !== null) {
    return directProject
  }
  if (dto.issue && typeof dto.issue === "object") {
    const issueProject = extractProjectIdFromRef(dto.issue.project)
    if (issueProject !== null) {
      return issueProject
    }
  }
  if (dto.sprint && typeof dto.sprint === "object") {
    const sprintProject = extractProjectIdFromRef(dto.sprint.project)
    if (sprintProject !== null) {
      return sprintProject
    }
  }
  return null
}

export class ChatMapper {
  public static hasExpandedChatMembers(dto: ApiChatDto): boolean {
    if (!Array.isArray(dto.chatMembers) || dto.chatMembers.length === 0) {
      return false
    }
    return dto.chatMembers.every((item) => isExpandedChatMemberDto(item))
  }

  public static extractTotalItems<T>(dto: ApiHydraCollectionDto<T>): number {
    if (typeof dto.totalItems === "number") {
      return dto.totalItems
    }
    if (typeof dto["hydra:totalItems"] === "number") {
      return dto["hydra:totalItems"]
    }
    return extractCollectionItems(dto).length
  }

  public static toChatMember(
    dto: ApiChatMemberDto,
    fallbackChatIri: string
  ): ChatMember {
    return Object.freeze({
      id: dto.id,
      chatIri: dto.chat ?? fallbackChatIri,
      member: mapUserSummary(dto.member),
      role: normalizeChatRole(dto.role),
      joinedAt: requireUtcIsoString(dto.joinedAt, "joinedAt"),
    })
  }

  public static toChat(dto: ApiChatDto): Chat {
    const iri = dto["@id"] ?? `/core-api/chats/${dto.id}`
    const orgRef = extractOrganizationRef(dto.organization)
    const members = Array.isArray(dto.chatMembers)
      ? dto.chatMembers
          .filter((item): item is ApiChatMemberDto =>
            isExpandedChatMemberDto(item)
          )
          .map((memberDto) => ChatMapper.toChatMember(memberDto, iri))
      : []

    const linkedProjectId = extractLinkedProjectId(dto)

    return Object.freeze({
      id: dto.id,
      iri,
      name: dto.name,
      type: normalizeChatType(dto.type),
      organizationId: orgRef.id,
      organizationIri: orgRef.iri,
      chatMembers: Object.freeze(members),
      ...(linkedProjectId !== null ? { linkedProjectId } : {}),
    })
  }

  public static toChats(
    dto: ApiHydraCollectionDto<ApiChatDto>
  ): readonly Chat[] {
    return Object.freeze(
      extractCollectionItems(dto).map((item) => ChatMapper.toChat(item))
    )
  }

  public static toChatMessage(dto: ApiChatMessageDto): ChatMessage {
    return Object.freeze({
      id: dto.id,
      iri: dto["@id"] ?? `/core-api/messages/${dto.id}`,
      chatIri: dto.chat,
      content: dto.content,
      sender: mapMessageSender(dto.sender, dto.senderUser),
      createdAt: requireUtcIsoString(dto.createdAt, "createdAt"),
      updatedAt: asOptionalUtcIsoString(dto.updatedAt) ?? null,
      isDeleted: Boolean(dto.isDeleted),
      parentIri: normalizeParentIri(dto.parent),
      systemMessage: mapSystemMessage(dto),
    })
  }

  public static toChatMessages(
    dto: ApiHydraCollectionDto<ApiChatMessageDto>
  ): readonly ChatMessage[] {
    return Object.freeze(
      extractCollectionItems(dto).map((item) => ChatMapper.toChatMessage(item))
    )
  }

  public static tryMapRealtimeMessage(payload: unknown): ChatMessage | null {
    if (typeof payload !== "object" || payload === null) {
      return null
    }

    const candidate = payload as Partial<ApiChatMessageDto>
    if (
      typeof candidate.id !== "number" ||
      !Number.isFinite(candidate.id) ||
      typeof candidate.content !== "string" ||
      typeof candidate.chat !== "string" ||
      typeof candidate.createdAt !== "string"
    ) {
      return null
    }

    try {
      return ChatMapper.toChatMessage(candidate as ApiChatMessageDto)
    } catch {
      return null
    }
  }

  public static tryMapRealtimeChat(payload: unknown): Chat | null {
    if (typeof payload !== "object" || payload === null) {
      return null
    }

    const candidate = payload as Partial<ApiChatDto>
    if (candidate["@type"] !== undefined && candidate["@type"] !== "Chat") {
      return null
    }
    if (
      typeof candidate.id !== "number" ||
      !Number.isFinite(candidate.id) ||
      typeof candidate.name !== "string"
    ) {
      return null
    }

    try {
      return ChatMapper.toChat(candidate as ApiChatDto)
    } catch {
      return null
    }
  }
}
