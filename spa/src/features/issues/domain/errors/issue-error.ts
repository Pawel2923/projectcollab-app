export interface IssueValidationViolation {
  readonly propertyPath?: string
  readonly message: string
  readonly code?: string
}

export interface ForbiddenIssueError {
  readonly kind: "forbidden"
  readonly message: string
}

export interface IssueNotFoundError {
  readonly kind: "not_found"
  readonly message: string
}

export interface IssueValidationError {
  readonly kind: "validation"
  readonly message: string
  readonly violations: readonly IssueValidationViolation[]
}

export interface ConflictIssueError {
  readonly kind: "conflict"
  readonly message: string
}

export interface TooManyRequestsIssueError {
  readonly kind: "too_many_requests"
  readonly message: string
}

export interface UnexpectedIssueError {
  readonly kind: "unexpected"
  readonly message: string
}

export type IssueError =
  | ForbiddenIssueError
  | IssueNotFoundError
  | IssueValidationError
  | ConflictIssueError
  | TooManyRequestsIssueError
  | UnexpectedIssueError

export type IssueErrorKind = IssueError["kind"]

const ISSUE_ERROR_KINDS: ReadonlySet<string> = new Set<IssueErrorKind>([
  "forbidden",
  "not_found",
  "validation",
  "conflict",
  "too_many_requests",
  "unexpected",
])

export function createForbiddenIssueError(
  message: string
): ForbiddenIssueError {
  return { kind: "forbidden", message }
}

export function createIssueNotFoundError(message: string): IssueNotFoundError {
  return { kind: "not_found", message }
}

export function createIssueValidationError(
  violations: readonly IssueValidationViolation[],
  message: string
): IssueValidationError {
  return { kind: "validation", message, violations }
}

export function createConflictIssueError(message: string): ConflictIssueError {
  return { kind: "conflict", message }
}

export function createTooManyRequestsIssueError(
  message: string
): TooManyRequestsIssueError {
  return { kind: "too_many_requests", message }
}

export function createUnexpectedIssueError(
  message: string
): UnexpectedIssueError {
  return { kind: "unexpected", message }
}

export function isIssueError(value: unknown): value is IssueError {
  if (typeof value !== "object" || value === null) {
    return false
  }
  const candidate = value as { kind?: unknown; message?: unknown }
  return (
    typeof candidate.kind === "string" &&
    ISSUE_ERROR_KINDS.has(candidate.kind) &&
    typeof candidate.message === "string"
  )
}
