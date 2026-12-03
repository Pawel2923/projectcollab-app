export const organizationKeys = {
  all: ["organizations"] as const,
  lists: () => ["organizations", "list"] as const,
  list: (page: number, itemsPerPage: number) =>
    ["organizations", "list", page, itemsPerPage] as const,
  details: () => ["organizations", "detail"] as const,
  detail: (organizationId: number) =>
    ["organizations", "detail", organizationId] as const,
  membersAll: () => ["organizations", "members"] as const,
  members: (organizationId: number) =>
    ["organizations", "members", organizationId] as const,
  recentProjects: (organizationId: number) =>
    ["organizations", "recent-projects", organizationId] as const,
  recentChats: (organizationId: number) =>
    ["organizations", "recent-chats", organizationId] as const,
  invitations: (organizationId: number) =>
    ["organizations", "invitations", organizationId] as const,
  invitationPreview: (code: string) =>
    ["organizations", "invitation-preview", code] as const,
}
