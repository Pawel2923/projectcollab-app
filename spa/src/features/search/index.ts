// Domain public types & helpers
export {
  countSearchResults,
  createEmptySearchResults,
  hasSearchResults,
  normalizeSearchQuery,
  type GlobalSearchResults,
  type SearchChatItem,
  type SearchIssueItem,
  type SearchOrganizationItem,
  type SearchProjectItem,
  type SearchUserItem,
} from "./domain/models/search-results"
export type { SearchError, SearchErrorKind } from "./domain/errors/search-error"

// Application query keys
export { searchKeys } from "./application/search-keys"

// Presentation public components
export { GlobalSearchTrigger } from "./presentation/components/GlobalSearchTrigger"
export {
  SearchCommandDialog,
  type SearchCommandDialogProps,
} from "./presentation/components/SearchCommandDialog"
export {
  SearchResultsView,
  type SearchResultsViewProps,
} from "./presentation/components/SearchResultsView"
