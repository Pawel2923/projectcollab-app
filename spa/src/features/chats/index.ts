// Domain public models & helpers
export type {
  Chat,
  ChatMember,
  ChatMessage,
  ChatParticipantCandidate,
  ChatRoleValue,
  ChatSystemMessageKind,
  ChatSystemMessageMetadata,
  ChatType,
  ChatUserSummary,
  GroupedOrganizationChats,
} from "./domain/models/chat"
export { parseChatId } from "./domain/services/chat-selection"
export {
  getChatDisplayName,
  isDefaultGeneralChatName,
} from "./domain/services/chat-naming"

// Application query keys
export { chatKeys } from "./application/chat-keys"

// Presentation
export {
  OrganizationChatsLayout,
  type OrganizationChatsLayoutProps,
} from "./presentation/components/OrganizationChatsLayout"
export {
  OrganizationChatsIndexView,
  type OrganizationChatsIndexViewProps,
} from "./presentation/components/OrganizationChatsIndexView"
export {
  ChatConversationView,
  type ChatConversationViewProps,
} from "./presentation/components/ChatConversationView"
export {
  GeneralChatView,
  type GeneralChatViewProps,
} from "./presentation/components/GeneralChatView"
