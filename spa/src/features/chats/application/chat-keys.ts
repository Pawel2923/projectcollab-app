export const chatKeys = {
  all: ["chats"] as const,
  organizationChats: (organizationId: number, userId: number) =>
    [...chatKeys.all, "organization-list", organizationId, userId] as const,
  generalChat: (organizationId: number, userId: number) =>
    [...chatKeys.all, "general", organizationId, userId] as const,
  detail: (chatId: number) => [...chatKeys.all, "detail", chatId] as const,
  messages: (chatId: number) => [...chatKeys.all, "messages", chatId] as const,
  messageByIri: (messageIri: string) =>
    [...chatKeys.all, "message", messageIri] as const,
  mentionResources: (
    organizationId: number,
    linkedProjectId: number | null = null
  ) =>
    [
      ...chatKeys.all,
      "mention-resources",
      organizationId,
      linkedProjectId,
    ] as const,
}
