import type { Project } from "../models/project"

export function filterProjectsByName(
  projects: readonly Project[],
  query: string
): readonly Project[] {
  const normalized = query.trim().toLowerCase()
  if (!normalized) {
    return projects
  }

  return projects.filter((project) =>
    project.name.toLowerCase().includes(normalized)
  )
}

export function calculateProjectsTotalPages(
  totalItems: number,
  itemsPerPage: number
): number {
  if (itemsPerPage <= 0 || totalItems <= 0) {
    return 1
  }
  return Math.max(1, Math.ceil(totalItems / itemsPerPage))
}

export function normalizeProjectsPage(rawPage: unknown): number {
  if (typeof rawPage === "number") {
    return Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1
  }

  if (typeof rawPage === "string") {
    const trimmed = rawPage.trim()
    if (!/^\d+$/.test(trimmed)) {
      return 1
    }
    const parsed = Number.parseInt(trimmed, 10)
    return parsed >= 1 ? parsed : 1
  }

  return 1
}

export function parseProjectId(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isInteger(raw) && raw >= 1 ? raw : null
  }

  if (typeof raw === "string") {
    const trimmed = raw.trim()
    if (!/^[1-9]\d*$/.test(trimmed)) {
      return null
    }
    const parsed = Number.parseInt(trimmed, 10)
    return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null
  }

  return null
}

export function generateProjectAcronym(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) {
    return ""
  }

  return trimmed
    .split(/\s+/)
    .map((word) => word.replace(/[^A-Za-z0-9]/g, ""))
    .filter((word) => word.length > 0)
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

export function getLegacyProjectBoardUrl(
  organizationId: number,
  projectId: number
): string {
  return `/organizations/${organizationId}/projects/${projectId}/table`
}

export function getLegacyProjectIssueListUrl(
  organizationId: number,
  projectId: number
): string {
  return `/organizations/${organizationId}/projects/${projectId}/list`
}

export function getLegacyProjectSprintsUrl(
  organizationId: number,
  projectId: number
): string {
  return `/organizations/${organizationId}/projects/${projectId}/sprints`
}

export function getLegacyProjectSettingsUrl(
  organizationId: number,
  projectId: number
): string {
  return `/organizations/${organizationId}/projects/${projectId}/settings`
}

export function getLegacyProjectIssueUrl(
  organizationId: number,
  projectId: number,
  issueId: number
): string {
  return `/organizations/${organizationId}/projects/${projectId}/issues/${issueId}`
}
