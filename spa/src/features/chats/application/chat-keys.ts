export const chatKeys = {
  all: ["chats"] as const,
  generalChat: (organizationId: number, userId: number) =>
    [...chatKeys.all, "general", organizationId, userId] as const,
  messages: (chatId: number) => [...chatKeys.all, "messages", chatId] as const,
  messageByIri: (messageIri: string) =>
    [...chatKeys.all, "message", messageIri] as const,
}
