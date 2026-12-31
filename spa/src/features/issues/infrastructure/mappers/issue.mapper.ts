import {
  asOptionalUtcIsoString,
  toUtcIsoString,
  type UtcIsoString,
} from "@/shared/datetime"
import type {
  BoardIssue,
  IssueAttachment,
  IssueComment,
  IssueDetail,
  IssuePriority,
  IssueReference,
  IssueResolution,
  IssueSprintAssignment,
  IssueStatus,
  IssueType,
  IssueUserSummary,
  ProjectSprint,
  SprintStatus,
} from "../../domain/models/issue"
import { extractAttachmentFilename } from "../../domain/services/issue-attachments"
import type {
  ApiAttachmentDto,
  ApiCommentDto,
  ApiHydraCollectionDto,
  ApiIssueDto,
  ApiIssueReferenceDto,
  ApiIssueSprintDto,
  ApiIssueStatusDto,
  ApiIssueTypeDto,
  ApiIssueUserDto,
  ApiResolutionDto,
  ApiSprintDto,
} from "../dto/issue-api.dto"

const VALID_PRIORITIES: ReadonlySet<string> = new Set<IssuePriority>([
  "low",
  "medium",
  "high",
  "critical",
])

const VALID_SPRINT_STATUSES: ReadonlySet<string> = new Set<SprintStatus>([
  "created",
  "started",
  "completed",
])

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

function parseNumericIdFromRef(
  ref:
    | string
    | {
        readonly "@id"?: string
        readonly id?: number
      }
    | null
    | undefined
): number {
  if (!ref) {
    return 0
  }

  if (typeof ref === "string") {
    const match = ref.match(/\/(\d+)(?:\/)?$/)
    return match?.[1] ? Number.parseInt(match[1], 10) : 0
  }

  if (typeof ref.id === "number") {
    return ref.id
  }

  if (typeof ref["@id"] === "string") {
    const match = ref["@id"].match(/\/(\d+)(?:\/)?$/)
    return match?.[1] ? Number.parseInt(match[1], 10) : 0
  }

  return 0
}

function resolveRefIri(
  ref:
    | string
    | {
        readonly "@id"?: string
        readonly id?: number
      }
    | null
    | undefined,
  resourceSegment: string
): string {
  if (!ref) {
    return ""
  }

  if (typeof ref === "string") {
    return ref
  }

  if (typeof ref["@id"] === "string" && ref["@id"].length > 0) {
    return ref["@id"]
  }

  if (typeof ref.id === "number") {
    return `/core-api/${resourceSegment}/${ref.id}`
  }

  return ""
}

function normalizePriority(raw?: string | null): IssuePriority {
  const normalized = raw?.trim().toLowerCase()
  if (normalized && VALID_PRIORITIES.has(normalized)) {
    return normalized as IssuePriority
  }
  return "medium"
}

function normalizeSprintStatus(raw?: string | null): SprintStatus {
  const normalized = raw?.trim().toLowerCase()
  if (normalized && VALID_SPRINT_STATUSES.has(normalized)) {
    return normalized as SprintStatus
  }
  return "created"
}

function mapUserSummary(
  raw: string | ApiIssueUserDto | null | undefined
): IssueUserSummary | null {
  if (!raw || typeof raw === "string") {
    return null
  }

  const id =
    typeof raw.id === "number" ? raw.id : parseNumericIdFromRef(raw["@id"])
  const iri = raw["@id"] ?? (id > 0 ? `/core-api/users/${id}` : "")

  return Object.freeze({
    id,
    iri,
    email: raw.email,
    username: raw.username ?? undefined,
    ...(raw.imageVersion !== undefined
      ? { imageVersion: raw.imageVersion }
      : {}),
    ...(raw.imageUrl !== undefined ? { imageUrl: raw.imageUrl } : {}),
  })
}

function mapIssueSprintAssignment(
  raw: string | ApiIssueSprintDto
): IssueSprintAssignment | null {
  const id =
    typeof raw === "string"
      ? parseNumericIdFromRef(raw)
      : typeof raw.id === "number"
        ? raw.id
        : parseNumericIdFromRef(raw["@id"])
  const sprint = typeof raw === "string" ? undefined : raw.sprint
  const sprintId = parseNumericIdFromRef(sprint)
  const sprintIri = resolveRefIri(sprint, "sprints")

  if (id <= 0 || sprintId <= 0 || sprintIri.length === 0) {
    return null
  }

  return Object.freeze({
    id,
    sprintId,
    sprintIri,
    isArchived: typeof raw === "string" ? false : Boolean(raw.isArchived),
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

export class IssueMapper {
  public static toBoardIssue(dto: ApiIssueDto): BoardIssue {
    const statusId = parseNumericIdFromRef(dto.status)
    const statusIri = resolveRefIri(dto.status, "issue_statuses")
    const typeIri = resolveRefIri(dto.type, "issue_types")
    const resolutionIri = dto.resolution
      ? resolveRefIri(dto.resolution, "resolutions") || null
      : null
    const parentIssueIri = dto.parentIssue
      ? resolveRefIri(dto.parentIssue, "issues") || null
      : null

    const assignees = Object.freeze(
      (dto.assignees ?? [])
        .map((entry) => mapUserSummary(entry))
        .filter((entry): entry is IssueUserSummary => entry !== null)
    )
    const sprintAssignments = Object.freeze(
      (dto.issueSprints ?? [])
        .map(mapIssueSprintAssignment)
        .filter((entry): entry is IssueSprintAssignment => entry !== null)
    )

    return Object.freeze({
      id: dto.id,
      iri: dto["@id"] ?? `/core-api/issues/${dto.id}`,
      key: dto.key,
      title: dto.title,
      description: dto.description ?? null,
      statusIri,
      statusId,
      typeIri,
      resolutionIri,
      priority: normalizePriority(dto.priority),
      estimatedMinutes:
        typeof dto.estimated === "number" && Number.isFinite(dto.estimated)
          ? Math.max(0, dto.estimated)
          : null,
      loggedMinutes:
        typeof dto.loggedTime === "number" && Number.isFinite(dto.loggedTime)
          ? Math.max(0, dto.loggedTime)
          : null,
      startDate: asOptionalUtcIsoString(dto.startDate) ?? null,
      endDate: asOptionalUtcIsoString(dto.endDate) ?? null,
      createdAt: requireUtcIsoString(dto.createdAt, "createdAt"),
      reporter: mapUserSummary(dto.reporter),
      assignees,
      parentIssueIri,
      sprintAssignments,
      isArchived: Boolean(dto.isArchived),
    })
  }

  public static toBoardIssues(
    dto: ApiHydraCollectionDto<ApiIssueDto>
  ): readonly BoardIssue[] {
    return Object.freeze(
      extractCollectionItems(dto).map((item) => IssueMapper.toBoardIssue(item))
    )
  }

  public static toIssueReference(
    raw: string | ApiIssueReferenceDto | null | undefined
  ): IssueReference | null {
    if (!raw) {
      return null
    }

    if (typeof raw === "string") {
      const id = parseNumericIdFromRef(raw)
      if (id <= 0) {
        return null
      }
      return Object.freeze({
        id,
        iri: raw,
        key: `#${id}`,
        title: "",
        isArchived: false,
      })
    }

    const id =
      typeof raw.id === "number" ? raw.id : parseNumericIdFromRef(raw["@id"])
    const iri = raw["@id"] ?? (id > 0 ? `/core-api/issues/${id}` : "")
    if (id <= 0 && iri.length === 0) {
      return null
    }

    return Object.freeze({
      id,
      iri,
      key: raw.key ?? (id > 0 ? `#${id}` : iri),
      title: raw.title ?? "",
      isArchived: Boolean(raw.isArchived),
    })
  }

  public static toIssueAttachment(dto: ApiAttachmentDto): IssueAttachment {
    const id =
      typeof dto.id === "number" ? dto.id : parseNumericIdFromRef(dto["@id"])
    const iri = dto["@id"] ?? `/core-api/attachments/${id}`
    const originalName = dto.originalName?.trim()

    return Object.freeze({
      id,
      iri,
      type: dto.type,
      path: dto.path,
      filename:
        originalName && originalName.length > 0
          ? originalName
          : extractAttachmentFilename(dto.path),
      pendingScan: Boolean(dto.pendingScan),
      uploadedAt: requireUtcIsoString(dto.uploadedAt, "uploadedAt"),
    })
  }

  public static toIssueDetail(dto: ApiIssueDto): IssueDetail {
    const base = IssueMapper.toBoardIssue(dto)
    const projectId = parseNumericIdFromRef(dto.project)

    const parentIssue = IssueMapper.toIssueReference(dto.parentIssue)
    const children = Object.freeze(
      (dto.children ?? [])
        .map((entry) => IssueMapper.toIssueReference(entry))
        .filter(
          (entry): entry is IssueReference =>
            entry !== null && !entry.isArchived
        )
    )
    const relatedIssues = Object.freeze(
      (dto.relatedIssues ?? [])
        .map((entry) => IssueMapper.toIssueReference(entry))
        .filter((entry): entry is IssueReference => entry !== null)
    )
    const relatedByIssues = Object.freeze(
      (dto.relatedByIssues ?? [])
        .map((entry) => IssueMapper.toIssueReference(entry))
        .filter(
          (entry): entry is IssueReference =>
            entry !== null && !entry.isArchived
        )
    )
    const attachments = Object.freeze(
      (dto.attachments ?? []).map((entry) =>
        IssueMapper.toIssueAttachment(entry)
      )
    )

    return Object.freeze({
      ...base,
      projectId,
      updatedAt: asOptionalUtcIsoString(dto.updatedAt) ?? null,
      parentIssue,
      children,
      relatedIssues,
      relatedByIssues,
      attachments,
    })
  }

  public static toIssueComment(dto: ApiCommentDto): IssueComment {
    const id =
      typeof dto.id === "number" ? dto.id : parseNumericIdFromRef(dto["@id"])
    const iri = dto["@id"] ?? `/core-api/comments/${id}`

    return Object.freeze({
      id,
      iri,
      content: dto.content,
      createdAt: requireUtcIsoString(dto.createdAt, "createdAt"),
      updatedAt: asOptionalUtcIsoString(dto.updatedAt) ?? null,
      isArchived: Boolean(dto.isArchived),
      commenter: mapUserSummary(dto.commenter),
    })
  }

  public static toIssueComments(
    dto: ApiHydraCollectionDto<ApiCommentDto>
  ): readonly IssueComment[] {
    return Object.freeze(
      extractCollectionItems(dto)
        .map((item) => IssueMapper.toIssueComment(item))
        .filter((comment) => !comment.isArchived)
    )
  }

  public static toIssueStatus(dto: ApiIssueStatusDto): IssueStatus {
    const id =
      typeof dto.id === "number" ? dto.id : parseNumericIdFromRef(dto["@id"])
    const iri = dto["@id"] ?? `/core-api/issue_statuses/${id}`
    return Object.freeze({ id, iri, value: dto.value })
  }

  public static toIssueStatuses(
    dto: ApiHydraCollectionDto<ApiIssueStatusDto>
  ): readonly IssueStatus[] {
    return Object.freeze(
      extractCollectionItems(dto).map((item) => IssueMapper.toIssueStatus(item))
    )
  }

  public static toIssueType(dto: ApiIssueTypeDto): IssueType {
    const id =
      typeof dto.id === "number" ? dto.id : parseNumericIdFromRef(dto["@id"])
    const iri = dto["@id"] ?? `/core-api/issue_types/${id}`
    return Object.freeze({ id, iri, value: dto.value })
  }

  public static toIssueTypes(
    dto: ApiHydraCollectionDto<ApiIssueTypeDto>
  ): readonly IssueType[] {
    return Object.freeze(
      extractCollectionItems(dto).map((item) => IssueMapper.toIssueType(item))
    )
  }

  public static toIssueResolution(dto: ApiResolutionDto): IssueResolution {
    const id =
      typeof dto.id === "number" ? dto.id : parseNumericIdFromRef(dto["@id"])
    const iri = dto["@id"] ?? `/core-api/resolutions/${id}`
    return Object.freeze({ id, iri, value: dto.value })
  }

  public static toIssueResolutions(
    dto: ApiHydraCollectionDto<ApiResolutionDto>
  ): readonly IssueResolution[] {
    return Object.freeze(
      extractCollectionItems(dto).map((item) =>
        IssueMapper.toIssueResolution(item)
      )
    )
  }

  public static toProjectSprint(dto: ApiSprintDto): ProjectSprint {
    const id =
      typeof dto.id === "number" ? dto.id : parseNumericIdFromRef(dto["@id"])
    const iri = dto["@id"] ?? `/core-api/sprints/${id}`
    return Object.freeze({
      id,
      iri,
      name: dto.name,
      goal: dto.goal ?? null,
      status: normalizeSprintStatus(dto.status),
      isArchived: Boolean(dto.isArchived),
      startDate: asOptionalUtcIsoString(dto.startDate) ?? null,
      endDate: asOptionalUtcIsoString(dto.endDate) ?? null,
      createdAt: asOptionalUtcIsoString(dto.createdAt) ?? null,
      updatedAt: asOptionalUtcIsoString(dto.updatedAt) ?? null,
    })
  }

  public static toProjectSprints(
    dto: ApiHydraCollectionDto<ApiSprintDto>
  ): readonly ProjectSprint[] {
    return Object.freeze(
      extractCollectionItems(dto).map((item) =>
        IssueMapper.toProjectSprint(item)
      )
    )
  }
}
