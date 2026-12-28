export function buildUserOrganizationsTopic(userId: number): string {
  return `/users/${userId}/organizations`
}

export function buildUserOrganizationMembersTopic(
  userId: number,
  organizationId: number
): string {
  return `/users/${userId}/organizations/${organizationId}/members`
}

export function buildUserOrganizationProjectsTopic(
  userId: number,
  organizationId: number
): string {
  return `/users/${userId}/organizations/${organizationId}/projects`
}

export function buildUserProjectTopic(
  userId: number,
  projectId: number
): string {
  return `/users/${userId}/projects/${projectId}`
}

export function buildUserProjectMembersTopic(
  userId: number,
  projectId: number
): string {
  return `/users/${userId}/projects/${projectId}/members`
}

export function buildUserProjectIssuesTopic(
  userId: number,
  projectId: number
): string {
  return `/users/${userId}/projects/${projectId}/issues`
}

export function buildUserProjectSprintsTopic(
  userId: number,
  projectId: number
): string {
  return `/users/${userId}/projects/${projectId}/sprints`
}

export function buildUserIssueCommentsTopic(
  userId: number,
  projectId: number,
  issueId: number
): string {
  return `/users/${userId}/projects/${projectId}/issues/${issueId}/comments`
}

export function buildUserChatsTopic(userId: number): string {
  return `/users/${userId}/chats`
}

export function buildUserChatMessagesTopic(
  userId: number,
  chatId: number
): string {
  return `/users/${userId}/chats/${chatId}`
}

export function buildUserCalendarSyncTopic(userId: number): string {
  return `/users/${userId}/calendar-sync`
}
