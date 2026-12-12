export const projectKeys = {
  all: ["projects"] as const,
  lists: () => [...projectKeys.all, "list"] as const,
  list: (organizationId: number, page: number, itemsPerPage: number) =>
    [...projectKeys.lists(), organizationId, { page, itemsPerPage }] as const,
  details: () => [...projectKeys.all, "detail"] as const,
  detail: (projectId: number) => [...projectKeys.details(), projectId] as const,
  members: (projectId: number) =>
    [...projectKeys.detail(projectId), "members"] as const,
  overview: (projectId: number) =>
    [...projectKeys.detail(projectId), "overview"] as const,
  reports: (projectId: number) =>
    [...projectKeys.detail(projectId), "reports"] as const,
}
