import type { IssueFilterOption, IssueSortOption } from "../domain/models/issue"

export const issueKeys = {
  all: ["issues"] as const,
  projectIssues: (projectId: number) =>
    [...issueKeys.all, "project", projectId] as const,
  boardIssues: (
    projectId: number,
    sortOptions: readonly IssueSortOption[],
    filterOptions: readonly IssueFilterOption[]
  ) =>
    [
      ...issueKeys.projectIssues(projectId),
      "board",
      { sortOptions, filterOptions },
    ] as const,
  searchIssues: (projectId: number, search: string) =>
    [...issueKeys.projectIssues(projectId), "search", search] as const,
  sprintIssues: (projectId: number, sprintId: number) =>
    [...issueKeys.projectIssues(projectId), "sprint", sprintId] as const,
  backlogIssues: (projectId: number) =>
    [...issueKeys.projectIssues(projectId), "backlog"] as const,
  statuses: (projectId: number) =>
    [...issueKeys.all, "statuses", projectId] as const,
  types: (projectId: number) => [...issueKeys.all, "types", projectId] as const,
  resolutions: (projectId: number) =>
    [...issueKeys.all, "resolutions", projectId] as const,
  sprints: (projectId: number) =>
    [...issueKeys.all, "sprints", projectId] as const,
  details: () => [...issueKeys.all, "detail"] as const,
  detail: (issueId: number) => [...issueKeys.details(), issueId] as const,
  comments: (issueId: number) =>
    [...issueKeys.all, "comments", issueId] as const,
}
