import {
  asOptionalUtcIsoString,
  toUtcIsoString,
  type UtcIsoString,
} from "@/shared/datetime"
import type {
  PaginatedProjects,
  Project,
  ProjectIssuePriority,
  ProjectIssueStatus,
  ProjectMember,
  ProjectMemberUser,
  ProjectOverviewIssue,
  ProjectOverviewSnapshot,
  ProjectRoleValue,
  ProjectSummarySprint,
} from "../../domain/models/project"
import type {
  ApiHydraCollectionDto,
  ApiProjectDto,
  ApiProjectIssueDto,
  ApiProjectIssueSprintDto,
  ApiProjectIssueStatusDto,
  ApiProjectMemberDto,
  ApiProjectSprintDto,
  ApiProjectUserSummaryDto,
} from "../dto/project-api.dto"

const VALID_PROJECT_ROLES: ReadonlySet<string> = new Set<ProjectRoleValue>([
  "CREATOR",
  "ADMIN",
  "PRODUCT_OWNER",
  "SCRUM_MASTER",
  "DEVELOPER",
  "EDITOR",
  "MEMBER",
  "VIEWER",
])

const VALID_PRIORITIES: ReadonlySet<string> = new Set<ProjectIssuePriority>([
  "low",
  "medium",
  "high",
  "critical",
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

function parseNumericIdFromRef(
  ref:
    | string
    | {
        readonly "@id"?: string
        readonly id?: number
      }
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

function normalizeProjectRole(
  role: ApiProjectMemberDto["role"]
): ProjectRoleValue | null {
  const raw = role?.value
  if (typeof raw === "string" && VALID_PROJECT_ROLES.has(raw)) {
    return raw as ProjectRoleValue
  }
  return null
}

function normalizePriority(raw?: string | null): ProjectIssuePriority {
  const normalized = raw?.trim().toLowerCase()
  if (normalized && VALID_PRIORITIES.has(normalized)) {
    return normalized as ProjectIssuePriority
  }
  return "medium"
}

function mapMemberUser(dto: ApiProjectUserSummaryDto): ProjectMemberUser {
  return Object.freeze({
    id: parseNumericIdFromRef(dto),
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

function extractActiveSprintIds(
  issueSprints?: readonly (string | ApiProjectIssueSprintDto)[]
): readonly number[] {
  if (!Array.isArray(issueSprints) || issueSprints.length === 0) {
    return Object.freeze([])
  }

  const seen = new Set<number>()
  const sprintIds: number[] = []

  for (const entry of issueSprints) {
    if (typeof entry === "string" || entry.isArchived) {
      continue
    }

    const sprintId = parseNumericIdFromRef(entry.sprint)
    if (sprintId > 0 && !seen.has(sprintId)) {
      seen.add(sprintId)
      sprintIds.push(sprintId)
    }
  }

  return Object.freeze(sprintIds)
}

export class ProjectMapper {
  public static toProject(dto: ApiProjectDto): Project {
    return Object.freeze({
      id: dto.id,
      organizationId: parseNumericIdFromRef(dto.organization),
      name: dto.name,
      isArchived: Boolean(dto.isArchived),
      memberCount: Array.isArray(dto.projectMembers)
        ? dto.projectMembers.length
        : 0,
      ...(dto.imageVersion !== undefined
        ? { imageVersion: dto.imageVersion }
        : {}),
      ...(dto.imageUrl !== undefined ? { imageUrl: dto.imageUrl } : {}),
    })
  }

  public static toPaginatedProjects(
    dto: ApiHydraCollectionDto<ApiProjectDto>,
    page: number,
    itemsPerPage: number
  ): PaginatedProjects {
    const rawItems = extractCollectionItems(dto)
    const items = Object.freeze(
      rawItems.map((item) => ProjectMapper.toProject(item))
    )

    return Object.freeze({
      items,
      totalItems: extractTotalItems(dto, items.length),
      page,
      itemsPerPage,
    })
  }

  public static toProjectMember(dto: ApiProjectMemberDto): ProjectMember {
    return Object.freeze({
      id: dto.id,
      projectId: parseNumericIdFromRef(dto.project),
      member: mapMemberUser(dto.member),
      role: normalizeProjectRole(dto.role),
      isBlocked: Boolean(dto.isBlocked),
      joinedAt: requireUtcIsoString(dto.joinedAt, "joinedAt"),
    })
  }

  public static toProjectMembers(
    dto: ApiHydraCollectionDto<ApiProjectMemberDto>
  ): readonly ProjectMember[] {
    return Object.freeze(
      extractCollectionItems(dto).map((item) =>
        ProjectMapper.toProjectMember(item)
      )
    )
  }

  public static toIssueStatus(
    dto: ApiProjectIssueStatusDto
  ): ProjectIssueStatus {
    const id =
      typeof dto.id === "number" ? dto.id : parseNumericIdFromRef(dto["@id"])
    const iri = dto["@id"] ?? `/core-api/issue_statuses/${id}`

    return Object.freeze({
      id,
      iri,
      value: dto.value,
    })
  }

  public static toSummarySprint(
    dto: ApiProjectSprintDto
  ): ProjectSummarySprint {
    const id =
      typeof dto.id === "number" ? dto.id : parseNumericIdFromRef(dto["@id"])
    const iri = dto["@id"] ?? `/core-api/sprints/${id}`

    return Object.freeze({
      id,
      iri,
      name: dto.name,
      isArchived: Boolean(dto.isArchived),
      startDate: asOptionalUtcIsoString(dto.startDate) ?? null,
      endDate: asOptionalUtcIsoString(dto.endDate) ?? null,
    })
  }

  public static toOverviewIssue(dto: ApiProjectIssueDto): ProjectOverviewIssue {
    const statusIri =
      typeof dto.status === "string"
        ? dto.status
        : (dto.status["@id"] ??
          (typeof dto.status.id === "number"
            ? `/core-api/issue_statuses/${dto.status.id}`
            : ""))
    const statusName =
      typeof dto.status === "object" && dto.status !== null
        ? dto.status.value
        : undefined

    return Object.freeze({
      id: dto.id,
      key: dto.key,
      title: dto.title,
      statusIri,
      statusName,
      priority: normalizePriority(dto.priority),
      estimatedMinutes:
        typeof dto.estimated === "number" && Number.isFinite(dto.estimated)
          ? Math.max(0, dto.estimated)
          : 0,
      loggedMinutes:
        typeof dto.loggedTime === "number" && Number.isFinite(dto.loggedTime)
          ? Math.max(0, dto.loggedTime)
          : 0,
      startDate: asOptionalUtcIsoString(dto.startDate) ?? null,
      endDate: asOptionalUtcIsoString(dto.endDate) ?? null,
      sprintIds: extractActiveSprintIds(dto.issueSprints),
    })
  }

  public static toOverviewSnapshot(
    issuesDto: ApiHydraCollectionDto<ApiProjectIssueDto>,
    statusesDto: ApiHydraCollectionDto<ApiProjectIssueStatusDto>,
    sprintsDto?: ApiHydraCollectionDto<ApiProjectSprintDto>
  ): ProjectOverviewSnapshot {
    const issues = Object.freeze(
      extractCollectionItems(issuesDto).map((item) =>
        ProjectMapper.toOverviewIssue(item)
      )
    )
    const statuses = Object.freeze(
      extractCollectionItems(statusesDto).map((item) =>
        ProjectMapper.toIssueStatus(item)
      )
    )
    const sprints = Object.freeze(
      sprintsDto
        ? extractCollectionItems(sprintsDto).map((item) =>
            ProjectMapper.toSummarySprint(item)
          )
        : []
    )

    return Object.freeze({
      issues,
      statuses,
      sprints,
    })
  }
}
