import { useQuery } from "@tanstack/react-query"
import { searchKeys } from "../../application/search-keys"
import { executeSearchGlobal } from "../../application/use-cases/search-global.use-case"
import {
  normalizeSearchQuery,
  type GlobalSearchResults,
} from "../../domain/models/search-results"
import type { SearchGatewayPort } from "../../domain/ports/search-gateway.port"
import { searchGateway as defaultSearchGateway } from "../../infrastructure/adapters/http-search-gateway"

export function useGlobalSearch(
  query: string,
  gateway: SearchGatewayPort = defaultSearchGateway
) {
  const normalizedQuery = normalizeSearchQuery(query)

  return useQuery<GlobalSearchResults>({
    queryKey: searchKeys.global(normalizedQuery),
    queryFn: async ({ signal }) => {
      const result = await executeSearchGlobal(gateway, {
        query: normalizedQuery,
        signal,
      })
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
    enabled: normalizedQuery.length > 0,
    staleTime: 30_000,
    retry: false,
  })
}
