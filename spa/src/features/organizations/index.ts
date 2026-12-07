// Domain public models & helpers
export {
  DEFAULT_ORGANIZATIONS_PAGE_SIZE,
  type Organization,
  type OrganizationChatSummary,
  type OrganizationChatsOverview,
  type OrganizationChatType,
  type OrganizationMember,
  type OrganizationMemberUser,
  type OrganizationProjectSummary,
  type OrganizationProjectsOverview,
  type OrganizationRoleValue,
  type PaginatedOrganizations,
} from "./domain/models/organization"
export {
  type AcceptedOrganizationInvitation,
  type InvitationExpiryPreset,
  type InvitationMaxUsesPreset,
  type OrganizationInvitation,
  type OrganizationInvitationPreview,
  type OrganizationInvitationStatus,
} from "./domain/models/organization-invitation"
export {
  normalizeOrganizationsPage,
  calculateTotalPages,
  parseOrganizationId,
  generateOrganizationAcronym,
  getOrganizationOverviewUrl,
  getOrganizationMembersUrl,
  getOrganizationSettingsUrl,
  getLegacyOrganizationProjectsUrl,
  getLegacyProjectSummaryUrl,
  getLegacyOrganizationChatsUrl,
  getLegacyChatUrl,
} from "./domain/services/organization-filtering"
export {
  extractAndNormalizeInvitationCode,
  formatInvitationCodeDisplay,
  getOrganizationJoinPath,
  buildOrganizationInvitationUrl,
  isInvitationJoinable,
} from "./domain/services/invitation-code"

export { canManageOrganization } from "./domain/services/organization-permissions"

// Application query keys
export { organizationKeys } from "./application/organization-keys"

// Presentation hooks (public cross-context contract)
export {
  useOrganizationMembersQuery,
  useOrganizationQuery,
} from "./presentation/hooks/use-organizations"

// Presentation
export {
  OrganizationsView,
  type OrganizationsViewProps,
} from "./presentation/components/OrganizationsView"
export {
  JoinOrganizationInvitationView,
  type JoinOrganizationInvitationViewProps,
} from "./presentation/components/JoinOrganizationInvitationView"
export {
  OrganizationDetailsLayout,
  type OrganizationDetailsLayoutProps,
} from "./presentation/components/OrganizationDetailsLayout"
export {
  OrganizationDetailErrorState,
  type OrganizationDetailErrorStateProps,
} from "./presentation/components/OrganizationDetailErrorState"
export {
  OrganizationOverviewView,
  type OrganizationOverviewViewProps,
} from "./presentation/components/OrganizationOverviewView"
export {
  OrganizationMembersView,
  type OrganizationMembersViewProps,
} from "./presentation/components/OrganizationMembersView"
export {
  OrganizationSettingsView,
  type OrganizationSettingsViewProps,
} from "./presentation/components/OrganizationSettingsView"
