import { ok, type Result } from "@/shared/result"
import type { SearchError } from "../../domain/errors/search-error"
import {
  createEmptySearchResults,
  normalizeSearchQuery,
  type GlobalSearchResults,
} from "../../domain/models/search-results"
import type { SearchGatewayPort } from "../../domain/ports/search-gateway.port"

export interface SearchGlobalQuery {
  readonly query: string
  readonly signal?: AbortSignal
}

export async function executeSearchGlobal(
  gateway: SearchGatewayPort,
  input: SearchGlobalQuery
): Promise<Result<GlobalSearchResults, SearchError>> {
  const normalizedQuery = normalizeSearchQuery(input.query)
  if (!normalizedQuery) {
    return ok(createEmptySearchResults())
  }

  return gateway.searchGlobal(normalizedQuery, {
    signal: input.signal,
  })
}
