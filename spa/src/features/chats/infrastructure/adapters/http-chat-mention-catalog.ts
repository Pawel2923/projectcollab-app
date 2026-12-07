import { apiClient as defaultApiClient, isApiError } from "@/shared/api"
import { err, ok, type Result } from "@/shared/result"
import {
  createTooManyRequestsChatError,
  createUnexpectedChatError,
  type ChatError,
} from "../../domain/errors/chat-error"
import {
  EMPTY_CHAT_MENTION_RESOURCES,
  type ChatMentionIssue,
  type ChatMentionProject,
  type ChatMentionResources,
  type ChatMentionSprint,
} from "../../domain/models/chat-mention"
import type {
  ChatMentionCatalogPort,
  FetchChatMentionResourcesParams,
} from "../../domain/ports/chat-mention-catalog.port"
import type { ApiHydraCollectionDto } from "../dto/chat-api.dto"
import type {
  ApiMentionIssueDto,
  ApiMentionSprintDto,
  ApiMentionProjectDto,
} from "../dto/chat-mention-api.dto"
import { ChatMentionMapper } from "../mappers/chat-mention.mapper"

interface HttpChatMentionCatalogDependencies {
  readonly apiClient?: typeof defaultApiClient
}

const PROJECT_BATCH_SIZE = 5

function isSkippableResourceError(error: unknown): boolean {
  return isApiError(error) && (error.status === 403 || error.status === 404)
}

function deduplicateById<T extends { readonly id: number }>(
  items: readonly T[]
): readonly T[] {
  const byId = new Map<number, T>()
  for (const item of items) {
    if (!byId.has(item.id)) {
      byId.set(item.id, item)
    }
  }
  return Object.freeze(Array.from(byId.values()))
}

export class HttpChatMentionCatalogAdapter implements ChatMentionCatalogPort {
  private readonly client: typeof defaultApiClient

  constructor(dependencies: HttpChatMentionCatalogDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
  }

  public async fetchMentionResources(
    params: FetchChatMentionResourcesParams
  ): Promise<Result<ChatMentionResources, ChatError>> {
    let projects: readonly ChatMentionProject[]

    try {
      const projectsResponse = await this.client.get<
        ApiHydraCollectionDto<ApiMentionProjectDto>
      >(
        `/core-api/projects?organizationId=${params.organizationId}&pagination=false`
      )
      projects = ChatMentionMapper.toProjects(
        projectsResponse,
        params.organizationId
      )
    } catch (error: unknown) {
      if (isSkippableResourceError(error)) {
        return ok(EMPTY_CHAT_MENTION_RESOURCES)
      }
      if (isApiError(error) && error.status === 429) {
        return err(createTooManyRequestsChatError(error.message))
      }
      return err(
        createUnexpectedChatError(
          error instanceof Error
            ? error.message
            : "Failed to load mention resources"
        )
      )
    }

    const projectsById = new Map<number, ChatMentionProject>(
      projects.map((project) => [project.id, project])
    )
    const projectIds: number[] = projects.map((project) => project.id)
    if (
      params.linkedProjectId !== null &&
      params.linkedProjectId !== undefined &&
      params.linkedProjectId > 0 &&
      !projectsById.has(params.linkedProjectId)
    ) {
      projectIds.push(params.linkedProjectId)
    }

    if (projectIds.length === 0) {
      return ok(
        Object.freeze({
          projects,
          issues: Object.freeze([]),
          sprints: Object.freeze([]),
        })
      )
    }

    const collectedIssues: ChatMentionIssue[] = []
    const collectedSprints: ChatMentionSprint[] = []

    for (
      let offset = 0;
      offset < projectIds.length;
      offset += PROJECT_BATCH_SIZE
    ) {
      const batchIds = projectIds.slice(offset, offset + PROJECT_BATCH_SIZE)
      const batchResults = await Promise.all(
        batchIds.map((projectId) =>
          this.fetchProjectIssuesAndSprints(
            projectId,
            params.organizationId,
            projectsById
          )
        )
      )

      for (const batchResult of batchResults) {
        collectedIssues.push(...batchResult.issues)
        collectedSprints.push(...batchResult.sprints)
      }
    }

    return ok(
      Object.freeze({
        projects,
        issues: deduplicateById(collectedIssues),
        sprints: deduplicateById(collectedSprints),
      })
    )
  }

  private async fetchProjectIssuesAndSprints(
    projectId: number,
    organizationId: number,
    projectsById: ReadonlyMap<number, ChatMentionProject>
  ): Promise<{
    readonly issues: readonly ChatMentionIssue[]
    readonly sprints: readonly ChatMentionSprint[]
  }> {
    const [issuesResult, sprintsResult] = await Promise.allSettled([
      this.client.get<ApiHydraCollectionDto<ApiMentionIssueDto>>(
        `/core-api/issues?projectId=${projectId}&pagination=false`
      ),
      this.client.get<ApiHydraCollectionDto<ApiMentionSprintDto>>(
        `/core-api/sprints?project=${projectId}&pagination=false`
      ),
    ])

    const mapOptions = {
      organizationId,
      fallbackProjectId: projectId,
      projectsById,
    }

    const issues =
      issuesResult.status === "fulfilled"
        ? ChatMentionMapper.toIssues(issuesResult.value, mapOptions)
        : []
    const sprints =
      sprintsResult.status === "fulfilled"
        ? ChatMentionMapper.toSprints(sprintsResult.value, mapOptions)
        : []

    return { issues, sprints }
  }
}

export const chatMentionCatalogAdapter = new HttpChatMentionCatalogAdapter()
