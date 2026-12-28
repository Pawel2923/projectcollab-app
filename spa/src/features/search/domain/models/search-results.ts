export interface SearchIssueItem {
  readonly id: number
  readonly title: string
  readonly key: string
  readonly type: string
  readonly projectName: string
  readonly projectId: number
  readonly organizationId: number
}

export interface SearchProjectItem {
  readonly id: number
  readonly name: string
  readonly organizationName: string
  readonly organizationId: number
}

export interface SearchOrganizationItem {
  readonly id: number
  readonly name: string
}

export interface SearchChatItem {
  readonly id: number
  readonly name: string
  readonly organizationId: number
  readonly organizationName: string
}

export interface SearchUserItem {
  readonly id: number
  readonly email: string
  readonly username: string
}

export interface GlobalSearchResults {
  readonly issues: readonly SearchIssueItem[]
  readonly projects: readonly SearchProjectItem[]
  readonly organizations: readonly SearchOrganizationItem[]
  readonly chats: readonly SearchChatItem[]
  readonly users: readonly SearchUserItem[]
}

export function normalizeSearchQuery(raw: unknown): string {
  if (typeof raw !== "string") {
    return ""
  }
  return raw.trim()
}

export function createEmptySearchResults(): GlobalSearchResults {
  return {
    issues: [],
    projects: [],
    organizations: [],
    chats: [],
    users: [],
  }
}

export function countSearchResults(results: GlobalSearchResults): number {
  return (
    results.issues.length +
    results.projects.length +
    results.organizations.length +
    results.chats.length +
    results.users.length
  )
}

export function hasSearchResults(results: GlobalSearchResults): boolean {
  return countSearchResults(results) > 0
}
