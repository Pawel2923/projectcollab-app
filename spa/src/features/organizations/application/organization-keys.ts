export const organizationKeys = {
  all: ["organizations"] as const,
  lists: () => ["organizations", "list"] as const,
  list: (page: number, itemsPerPage: number) =>
    ["organizations", "list", page, itemsPerPage] as const,
  membersAll: () => ["organizations", "members"] as const,
  members: (organizationId: number) =>
    ["organizations", "members", organizationId] as const,
  invitableUsers: () => ["organizations", "invitable-users"] as const,
}
