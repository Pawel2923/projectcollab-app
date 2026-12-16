export interface ProjectValidationViolation {
  readonly propertyPath: string
  readonly message: string
  readonly code?: string
}

export interface ProjectValidationError {
  readonly kind: "validation_error"
  readonly message: string
  readonly violations: readonly ProjectValidationViolation[]
}

export interface ForbiddenProjectError {
  readonly kind: "forbidden"
  readonly message: string
}

export interface ProjectNotFoundError {
  readonly kind: "not_found"
  readonly message: string
}

export interface ProjectMemberAlreadyExistsError {
  readonly kind: "member_already_in_project"
  readonly message: string
}

export interface TooManyRequestsProjectError {
  readonly kind: "too_many_requests"
  readonly message: string
}

export interface UnexpectedProjectError {
  readonly kind: "unexpected_error"
  readonly message: string
}

export type CreateProjectError =
  ProjectValidationError | ForbiddenProjectError | UnexpectedProjectError

export type InviteProjectMemberError =
  | ProjectValidationError
  | ForbiddenProjectError
  | ProjectMemberAlreadyExistsError
  | TooManyRequestsProjectError
  | UnexpectedProjectError

export type ProjectError =
  | ProjectValidationError
  | ForbiddenProjectError
  | ProjectNotFoundError
  | ProjectMemberAlreadyExistsError
  | TooManyRequestsProjectError
  | UnexpectedProjectError

export type ProjectErrorKind = ProjectError["kind"]

const PROJECT_ERROR_KINDS: ReadonlySet<string> = new Set<ProjectErrorKind>([
  "validation_error",
  "forbidden",
  "not_found",
  "member_already_in_project",
  "too_many_requests",
  "unexpected_error",
])

export function createProjectValidationError(
  violations: readonly ProjectValidationViolation[],
  message: string = "Validation failed"
): ProjectValidationError {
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

export function createForbiddenProjectError(
  message: string = "Forbidden"
): ForbiddenProjectError {
  return Object.freeze({
    kind: "forbidden",
    message,
  })
}

export function createProjectNotFoundError(
  message: string = "Project not found"
): ProjectNotFoundError {
  return Object.freeze({
    kind: "not_found",
    message,
  })
}

export function createProjectMemberAlreadyExistsError(
  message: string = "User is already a member of this project"
): ProjectMemberAlreadyExistsError {
  return Object.freeze({
    kind: "member_already_in_project",
    message,
  })
}

export function createTooManyRequestsProjectError(
  message: string = "Too many requests"
): TooManyRequestsProjectError {
  return Object.freeze({
    kind: "too_many_requests",
    message,
  })
}

export function createUnexpectedProjectError(
  message: string = "Unexpected project error"
): UnexpectedProjectError {
  return Object.freeze({
    kind: "unexpected_error",
    message,
  })
}

export function isProjectError(value: unknown): value is ProjectError {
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
    !PROJECT_ERROR_KINDS.has(candidate.kind) ||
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
