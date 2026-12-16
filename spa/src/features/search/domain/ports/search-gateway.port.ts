import type { Result } from "@/shared/result"
import type { SearchError } from "../errors/search-error"
import type { GlobalSearchResults } from "../models/search-results"

export interface SearchGatewayPort {
  searchGlobal(
    query: string,
    options?: { readonly signal?: AbortSignal }
  ): Promise<Result<GlobalSearchResults, SearchError>>
}
