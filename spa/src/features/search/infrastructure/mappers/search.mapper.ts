import { isApiError } from "@/shared/api"
import {
  createSearchError,
  type SearchError,
} from "../../domain/errors/search-error"
import type {
  GlobalSearchResults,
  SearchChatItem,
  SearchIssueItem,
  SearchOrganizationItem,
  SearchProjectItem,
  SearchUserItem,
} from "../../domain/models/search-results"
import type {
  ApiSearchChatDto,
  ApiSearchIssueDto,
  ApiSearchOrganizationDto,
  ApiSearchProjectDto,
  ApiSearchResultDto,
  ApiSearchUserDto,
} from "../dto/search-api.dto"

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0
}

function mapIssue(dto: ApiSearchIssueDto): SearchIssueItem | null {
  if (
    !isFiniteNumber(dto.id) ||
    !isNonEmptyString(dto.title) ||
    !isNonEmptyString(dto.key) ||
    !isNonEmptyString(dto.type) ||
    !isNonEmptyString(dto.projectName) ||
    !isFiniteNumber(dto.projectId) ||
    !isFiniteNumber(dto.organizationId)
  ) {
    return null
  }
  return {
    id: dto.id,
    title: dto.title,
    key: dto.key,
    type: dto.type,
    projectName: dto.projectName,
    projectId: dto.projectId,
    organizationId: dto.organizationId,
  }
}

function mapProject(dto: ApiSearchProjectDto): SearchProjectItem | null {
  if (
    !isFiniteNumber(dto.id) ||
    !isNonEmptyString(dto.name) ||
    !isNonEmptyString(dto.organizationName) ||
    !isFiniteNumber(dto.organizationId)
  ) {
    return null
  }
  return {
    id: dto.id,
    name: dto.name,
    organizationName: dto.organizationName,
    organizationId: dto.organizationId,
  }
}

function mapOrganization(
  dto: ApiSearchOrganizationDto
): SearchOrganizationItem | null {
  if (!isFiniteNumber(dto.id) || !isNonEmptyString(dto.name)) {
    return null
  }
  return {
    id: dto.id,
    name: dto.name,
  }
}

function mapChat(dto: ApiSearchChatDto): SearchChatItem | null {
  if (
    !isFiniteNumber(dto.id) ||
    !isNonEmptyString(dto.name) ||
    !isFiniteNumber(dto.organizationId) ||
    !isNonEmptyString(dto.organizationName)
  ) {
    return null
  }
  return {
    id: dto.id,
    name: dto.name,
    organizationId: dto.organizationId,
    organizationName: dto.organizationName,
  }
}

function mapUser(dto: ApiSearchUserDto): SearchUserItem | null {
  if (
    !isFiniteNumber(dto.id) ||
    !isNonEmptyString(dto.email) ||
    !isNonEmptyString(dto.username)
  ) {
    return null
  }
  return {
    id: dto.id,
    email: dto.email,
    username: dto.username,
  }
}

function mapList<TDto, TItem>(
  items: readonly TDto[] | undefined,
  mapper: (item: TDto) => TItem | null
): readonly TItem[] {
  if (!Array.isArray(items)) {
    return []
  }
  const mapped: TItem[] = []
  for (const item of items) {
    if (typeof item !== "object" || item === null) {
      continue
    }
    const result = mapper(item)
    if (result !== null) {
      mapped.push(result)
    }
  }
  return mapped
}

export const SearchMapper = {
  toGlobalSearchResults(dto: ApiSearchResultDto): GlobalSearchResults {
    return {
      issues: mapList(dto.issues, mapIssue),
      projects: mapList(dto.projects, mapProject),
      organizations: mapList(dto.organizations, mapOrganization),
      chats: mapList(dto.chats, mapChat),
      users: mapList(dto.users, mapUser),
    }
  },

  toError(error: unknown): SearchError {
    if (isApiError(error)) {
      if (error.status === 401) {
        return createSearchError("unauthorized", error.message)
      }
      if (error.status === 403) {
        return createSearchError("forbidden", error.message)
      }
      if (error.status === 0) {
        return createSearchError("network", error.message)
      }
      return createSearchError("unknown", error.message)
    }

    if (error instanceof TypeError) {
      return createSearchError("network", error.message)
    }

    if (error instanceof Error) {
      return createSearchError("unknown", error.message)
    }

    return createSearchError("unknown", "Unknown search error")
  },
}
