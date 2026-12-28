import { QueryClient } from "@tanstack/react-query"
import { isApiError } from "./api-error"

const NON_RETRYABLE_STATUS_CODES = new Set([400, 401, 403, 404, 422])
const MAX_QUERY_RETRIES = 1

export function shouldRetryQuery(
  failureCount: number,
  error: unknown
): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) {
    return false
  }
  if (isApiError(error) && NON_RETRYABLE_STATUS_CODES.has(error.status)) {
    return false
  }
  return true
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      refetchOnWindowFocus: false,
      retry: shouldRetryQuery,
    },
  },
})
