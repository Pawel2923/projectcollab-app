import { asOptionalUtcIsoString } from "@/shared/datetime"
import type {
  ChatMentionIssue,
  ChatMentionProject,
  ChatMentionSprint,
} from "../../domain/models/chat-mention"
import type { ApiHydraCollectionDto } from "../dto/chat-api.dto"
import type {
  ApiMentionIssueDto,
  ApiMentionProjectDto,
  ApiMentionSprintDto,
  ApiResourceRefDto,
} from "../dto/chat-mention-api.dto"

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

function extractNumericId(ref?: ApiResourceRefDto): number | null {
  if (!ref) {
    return null
  }
  if (typeof ref === "string") {
    const match = ref.match(/\/(\d+)(?:\/)?$/)
    const parsed = match?.[1] ? Number.parseInt(match[1], 10) : 0
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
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
    const parsed = match?.[1] ? Number.parseInt(match[1], 10) : 0
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
  }
  return null
}

export interface MapProjectScopedMentionOptions {
  readonly organizationId: number
  readonly fallbackProjectId: number | null
  readonly projectsById: ReadonlyMap<number, ChatMentionProject>
}

export class ChatMentionMapper {
  public static toProjects(
    dto: ApiHydraCollectionDto<ApiMentionProjectDto>,
    fallbackOrganizationId: number
  ): readonly ChatMentionProject[] {
    const result: ChatMentionProject[] = []

    for (const item of extractCollectionItems(dto)) {
      if (item.isArchived) {
        continue
      }
      const name = item.name?.trim()
      if (!name || typeof item.id !== "number" || item.id <= 0) {
        continue
      }
      const organizationId =
        extractNumericId(item.organization) ?? fallbackOrganizationId

      result.push(
        Object.freeze({
          kind: "project",
          id: item.id,
          organizationId,
          name,
        })
      )
    }

    return Object.freeze(result)
  }

  public static toIssues(
    dto: ApiHydraCollectionDto<ApiMentionIssueDto>,
    options: MapProjectScopedMentionOptions
  ): readonly ChatMentionIssue[] {
    const result: ChatMentionIssue[] = []

    for (const item of extractCollectionItems(dto)) {
      const key = item.key?.trim()
      if (!key || typeof item.id !== "number" || item.id <= 0) {
        continue
      }

      const projectId =
        extractNumericId(item.project) ?? options.fallbackProjectId
      const matchedProject =
        projectId !== null ? options.projectsById.get(projectId) : undefined

      result.push(
        Object.freeze({
          kind: "issue",
          id: item.id,
          key,
          title: item.title?.trim() ?? "",
          projectId,
          projectName: matchedProject?.name,
          organizationId:
            matchedProject?.organizationId ?? options.organizationId,
        })
      )
    }

    return Object.freeze(result)
  }

  public static toSprints(
    dto: ApiHydraCollectionDto<ApiMentionSprintDto>,
    options: MapProjectScopedMentionOptions
  ): readonly ChatMentionSprint[] {
    const result: ChatMentionSprint[] = []

    for (const item of extractCollectionItems(dto)) {
      const name = item.name?.trim()
      if (!name || typeof item.id !== "number" || item.id <= 0) {
        continue
      }

      const projectId =
        extractNumericId(item.project) ?? options.fallbackProjectId
      const matchedProject =
        projectId !== null ? options.projectsById.get(projectId) : undefined

      result.push(
        Object.freeze({
          kind: "sprint",
          id: item.id,
          name,
          projectId,
          projectName: matchedProject?.name,
          organizationId:
            matchedProject?.organizationId ?? options.organizationId,
          startDate: asOptionalUtcIsoString(item.startDate) ?? null,
          endDate: asOptionalUtcIsoString(item.endDate) ?? null,
        })
      )
    }

    return Object.freeze(result)
  }
}
