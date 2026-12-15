import type {
  SearchChatItem,
  SearchIssueItem,
  SearchOrganizationItem,
  SearchProjectItem,
  SearchUserItem,
} from "../domain/models/search-results"

export type SearchDestination =
  | {
      readonly to: "/organizations/$organizationId/projects/$projectId/issues/$issueId"
      readonly params: {
        readonly organizationId: string
        readonly projectId: string
        readonly issueId: string
      }
    }
  | {
      readonly to: "/organizations/$organizationId/projects/$projectId"
      readonly params: {
        readonly organizationId: string
        readonly projectId: string
      }
    }
  | {
      readonly to: "/organizations/$organizationId/overview"
      readonly params: {
        readonly organizationId: string
      }
    }
  | {
      readonly to: "/organizations/$organizationId/chats/$chatId"
      readonly params: {
        readonly organizationId: string
        readonly chatId: string
      }
    }
  | {
      readonly to: "/search"
      readonly search?: { readonly q?: string }
    }

export function getIssueSearchDestination(issue: SearchIssueItem) {
  return {
    to: "/organizations/$organizationId/projects/$projectId/issues/$issueId",
    params: {
      organizationId: String(issue.organizationId),
      projectId: String(issue.projectId),
      issueId: String(issue.id),
    },
  } as const
}

export function getProjectSearchDestination(project: SearchProjectItem) {
  return {
    to: "/organizations/$organizationId/projects/$projectId",
    params: {
      organizationId: String(project.organizationId),
      projectId: String(project.id),
    },
  } as const
}

export function getOrganizationSearchDestination(
  organization: SearchOrganizationItem
) {
  return {
    to: "/organizations/$organizationId/overview",
    params: {
      organizationId: String(organization.id),
    },
  } as const
}

export function getChatSearchDestination(chat: SearchChatItem) {
  return {
    to: "/organizations/$organizationId/chats/$chatId",
    params: {
      organizationId: String(chat.organizationId),
      chatId: String(chat.id),
    },
  } as const
}

export function getUserSearchDestination(user: SearchUserItem) {
  return {
    to: "/search",
    search: { q: user.username },
  } as const
}

export function getSearchPageDestination(query?: string) {
  const trimmed = query?.trim()
  return trimmed
    ? ({ to: "/search", search: { q: trimmed } } as const)
    : ({ to: "/search" } as const)
}
