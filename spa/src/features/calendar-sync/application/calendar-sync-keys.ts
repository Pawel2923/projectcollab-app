export const calendarSyncKeys = {
  all: ["calendar-sync"] as const,
  projects: () => [...calendarSyncKeys.all, "project"] as const,
  project: (projectId: number) =>
    [...calendarSyncKeys.projects(), projectId] as const,
}
