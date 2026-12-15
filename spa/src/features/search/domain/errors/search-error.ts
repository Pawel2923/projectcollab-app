export type SearchErrorKind =
  "unauthorized" | "forbidden" | "network" | "unknown"

export interface SearchError {
  readonly kind: SearchErrorKind
  readonly message: string
}

export function createSearchError(
  kind: SearchErrorKind,
  message: string
): SearchError {
  return { kind, message }
}
