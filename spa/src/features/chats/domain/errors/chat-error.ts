export interface ChatValidationViolation {
  readonly propertyPath: string
  readonly message: string
  readonly code?: string
}

export interface ChatValidationError {
  readonly kind: "validation_error"
  readonly message: string
  readonly violations: readonly ChatValidationViolation[]
}

export interface ForbiddenChatError {
  readonly kind: "forbidden"
  readonly message: string
}

export interface ChatNotFoundError {
  readonly kind: "not_found"
  readonly message: string
}

export interface ChatNameConflictError {
  readonly kind: "chat_name_conflict"
  readonly message: string
}

export interface ChatMemberAlreadyExistsError {
  readonly kind: "member_already_in_chat"
  readonly message: string
}

export interface TooManyRequestsChatError {
  readonly kind: "too_many_requests"
  readonly message: string
}

export interface UnexpectedChatError {
  readonly kind: "unexpected_error"
  readonly message: string
}

export type GetChatError =
  | ForbiddenChatError
  | ChatNotFoundError
  | TooManyRequestsChatError
  | UnexpectedChatError

export type CreateChatError =
  | ChatValidationError
  | ChatNameConflictError
  | ForbiddenChatError
  | ChatNotFoundError
  | TooManyRequestsChatError
  | UnexpectedChatError

export type InviteChatMemberError =
  | ChatValidationError
  | ChatMemberAlreadyExistsError
  | ForbiddenChatError
  | ChatNotFoundError
  | TooManyRequestsChatError
  | UnexpectedChatError

export type RemoveChatMemberError =
  | ChatValidationError
  | ForbiddenChatError
  | ChatNotFoundError
  | TooManyRequestsChatError
  | UnexpectedChatError

export type GetChatMessageError =
  | ForbiddenChatError
  | ChatNotFoundError
  | TooManyRequestsChatError
  | UnexpectedChatError

export type SendChatMessageError =
  | ChatValidationError
  | ForbiddenChatError
  | ChatNotFoundError
  | TooManyRequestsChatError
  | UnexpectedChatError

export type EditChatMessageError =
  | ChatValidationError
  | ForbiddenChatError
  | ChatNotFoundError
  | TooManyRequestsChatError
  | UnexpectedChatError

export type DeleteChatMessageError =
  | ForbiddenChatError
  | ChatNotFoundError
  | TooManyRequestsChatError
  | UnexpectedChatError

export type ChatError =
  | ChatValidationError
  | ChatNameConflictError
  | ChatMemberAlreadyExistsError
  | ForbiddenChatError
  | ChatNotFoundError
  | TooManyRequestsChatError
  | UnexpectedChatError

export type ChatErrorKind = ChatError["kind"]

const CHAT_ERROR_KINDS: ReadonlySet<string> = new Set<ChatErrorKind>([
  "validation_error",
  "chat_name_conflict",
  "member_already_in_chat",
  "forbidden",
  "not_found",
  "too_many_requests",
  "unexpected_error",
])

export function createChatValidationError(
  violations: readonly ChatValidationViolation[],
  message: string = "Validation failed"
): ChatValidationError {
  const frozenViolations = Object.freeze(
    violations.map((v) =>
      Object.freeze(
        v.code !== undefined
          ? {
              propertyPath: v.propertyPath,
              message: v.message,
              code: v.code,
            }
          : {
              propertyPath: v.propertyPath,
              message: v.message,
            }
      )
    )
  )

  return Object.freeze({
    kind: "validation_error",
    message,
    violations: frozenViolations,
  })
}

export function createForbiddenChatError(
  message: string = "Forbidden"
): ForbiddenChatError {
  return Object.freeze({
    kind: "forbidden",
    message,
  })
}

export function createChatNotFoundError(
  message: string = "Chat resource not found"
): ChatNotFoundError {
  return Object.freeze({
    kind: "not_found",
    message,
  })
}

export function createChatNameConflictError(
  message: string = "Chat with this name already exists"
): ChatNameConflictError {
  return Object.freeze({
    kind: "chat_name_conflict",
    message,
  })
}

export function createChatMemberAlreadyExistsError(
  message: string = "User is already a member of this chat"
): ChatMemberAlreadyExistsError {
  return Object.freeze({
    kind: "member_already_in_chat",
    message,
  })
}

export function createTooManyRequestsChatError(
  message: string = "Too many requests"
): TooManyRequestsChatError {
  return Object.freeze({
    kind: "too_many_requests",
    message,
  })
}

export function createUnexpectedChatError(
  message: string = "Unexpected chat error"
): UnexpectedChatError {
  return Object.freeze({
    kind: "unexpected_error",
    message,
  })
}

export function isChatError(value: unknown): value is ChatError {
  if (typeof value !== "object" || value === null) {
    return false
  }
  const candidate = value as {
    kind?: unknown
    message?: unknown
    violations?: unknown
  }
  if (
    typeof candidate.kind !== "string" ||
    !CHAT_ERROR_KINDS.has(candidate.kind) ||
    typeof candidate.message !== "string"
  ) {
    return false
  }
  if (
    candidate.kind === "validation_error" &&
    !Array.isArray(candidate.violations)
  ) {
    return false
  }
  return true
}
