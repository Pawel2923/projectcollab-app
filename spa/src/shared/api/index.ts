export {
  apiClient,
  apiFetch,
  apiFetchBlob,
  formatApiUrl,
  notifyAuthFailure,
  notifyEmailVerificationRequired,
  notifyTokenRefreshed,
  onAuthFailure,
  onEmailVerificationRequired,
  onTokenRefreshed,
  refreshTokens,
  setRefreshTokenResolver,
  type ApiRequestOptions,
  type AuthFailureCallback,
  type EmailVerificationRequiredCallback,
  type RefreshTokenResolver,
  type TokenRefreshedCallback,
} from "./api-client"
export { createApiError, isApiError, type ApiError } from "./api-error"
export {
  DEFAULT_MAX_COLLECTION_PAGES,
  fetchAllHydraPages,
  MAX_COLLECTION_PAGE_SIZE,
  type FetchAllHydraPagesOptions,
  type HydraCollectionPageDto,
  type HydraPageClient,
  type HydraViewDto,
} from "./fetch-all-pages"
export {
  buildMercureUrl,
  computeMercureRetryDelayMs,
  subscribeToMercure,
  type MercureEventSourceFactory,
  type MercureEventSourceLike,
  type MercureOnlineEventTarget,
  type SubscribeToMercureOptions,
} from "./mercure"
export {
  buildUserCalendarSyncTopic,
  buildUserChatMessagesTopic,
  buildUserChatsTopic,
  buildUserIssueCommentsTopic,
  buildUserOrganizationMembersTopic,
  buildUserOrganizationProjectsTopic,
  buildUserOrganizationsTopic,
  buildUserProjectIssuesTopic,
  buildUserProjectMembersTopic,
  buildUserProjectSprintsTopic,
  buildUserProjectTopic,
} from "./mercure-topics"
export {
  useMercureSubscription,
  type UseMercureSubscriptionOptions,
} from "./use-mercure-subscription"
export { queryClient, shouldRetryQuery } from "./query-client"
export {
  SYMFONY_VIOLATION_CODES,
  SYMFONY_VIOLATION_MESSAGE_MAP,
  type SymfonyViolationCode,
} from "./symfony-violation-codes"
export {
  mapApiPlatformValidationError,
  mapApiPlatformViolation,
  mapApiPlatformViolations,
  translateSymfonyViolation,
  type MappedValidationResult,
  type MappedViolation,
  type MapViolationsOptions,
} from "./violation-mapper"
export type { ApiPlatformErrorPayload, ApiPlatformViolation } from "./types"
