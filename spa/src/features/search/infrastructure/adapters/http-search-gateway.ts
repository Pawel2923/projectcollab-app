import { apiClient as defaultApiClient } from "@/shared/api"
import { err, ok, type Result } from "@/shared/result"
import type { SearchError } from "../../domain/errors/search-error"
import type { GlobalSearchResults } from "../../domain/models/search-results"
import type { SearchGatewayPort } from "../../domain/ports/search-gateway.port"
import type { ApiSearchResultDto } from "../dto/search-api.dto"
import { SearchMapper } from "../mappers/search.mapper"

interface HttpSearchGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
}

export class HttpSearchGateway implements SearchGatewayPort {
  private readonly client: typeof defaultApiClient

  constructor(dependencies: HttpSearchGatewayDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
  }

  public async searchGlobal(
    query: string,
    options?: { readonly signal?: AbortSignal }
  ): Promise<Result<GlobalSearchResults, SearchError>> {
    try {
      const dto = await this.client.get<ApiSearchResultDto>(
        `/search?q=${encodeURIComponent(query)}`,
        options?.signal ? { signal: options.signal } : undefined
      )
      return ok(SearchMapper.toGlobalSearchResults(dto))
    } catch (error: unknown) {
      return err(SearchMapper.toError(error))
    }
  }
}

export const searchGateway = new HttpSearchGateway()
