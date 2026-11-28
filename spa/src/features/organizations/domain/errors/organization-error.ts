export interface OrganizationValidationViolation {
  readonly propertyPath: string
  readonly message: string
  readonly code?: string
}

export interface OrganizationValidationError {
  readonly kind: "validation_error"
  readonly message: string
  readonly violations: readonly OrganizationValidationViolation[]
}

export interface ForbiddenOrganizationError {
  readonly kind: "forbidden"
  readonly message: string
}

export interface OrganizationNotFoundError {
  readonly kind: "not_found"
  readonly message: string
}

export interface MemberAlreadyExistsError {
  readonly kind: "member_already_exists"
  readonly message: string
}

export interface UnexpectedOrganizationError {
  readonly kind: "unexpected_error"
  readonly message: string
}

export type CreateOrganizationError =
  | OrganizationValidationError
  | ForbiddenOrganizationError
  | UnexpectedOrganizationError

export type ArchiveOrganizationError =
  | ForbiddenOrganizationError
  | OrganizationNotFoundError
  | UnexpectedOrganizationError

export type InviteOrganizationMemberError =
  | MemberAlreadyExistsError
  | OrganizationValidationError
  | ForbiddenOrganizationError
  | OrganizationNotFoundError
  | UnexpectedOrganizationError

export type UpdateOrganizationError =
  | OrganizationValidationError
  | ForbiddenOrganizationError
  | OrganizationNotFoundError
  | UnexpectedOrganizationError

export type UpdateOrganizationMemberRoleError =
  | OrganizationValidationError
  | ForbiddenOrganizationError
  | OrganizationNotFoundError
  | UnexpectedOrganizationError

export type RemoveOrganizationMemberError =
  | ForbiddenOrganizationError
  | OrganizationNotFoundError
  | UnexpectedOrganizationError

export type OrganizationError =
  | OrganizationValidationError
  | ForbiddenOrganizationError
  | OrganizationNotFoundError
  | MemberAlreadyExistsError
  | UnexpectedOrganizationError

export type OrganizationErrorKind = OrganizationError["kind"]

const ORGANIZATION_ERROR_KINDS: ReadonlySet<string> =
  new Set<OrganizationErrorKind>([
    "validation_error",
    "forbidden",
    "not_found",
    "member_already_exists",
    "unexpected_error",
  ])

export function createOrganizationValidationError(
  violations: readonly OrganizationValidationViolation[],
  message: string = "Validation failed"
): OrganizationValidationError {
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

export function createForbiddenOrganizationError(
  message: string = "Forbidden"
): ForbiddenOrganizationError {
  return Object.freeze({
    kind: "forbidden",
    message,
  })
}

export function createOrganizationNotFoundError(
  message: string = "Organization not found"
): OrganizationNotFoundError {
  return Object.freeze({
    kind: "not_found",
    message,
  })
}

export function createMemberAlreadyExistsError(
  message: string = "User is already a member of this organization"
): MemberAlreadyExistsError {
  return Object.freeze({
    kind: "member_already_exists",
    message,
  })
}

export function createUnexpectedOrganizationError(
  message: string = "Unexpected organization error"
): UnexpectedOrganizationError {
  return Object.freeze({
    kind: "unexpected_error",
    message,
  })
}

export function isOrganizationError(
  value: unknown
): value is OrganizationError {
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
    !ORGANIZATION_ERROR_KINDS.has(candidate.kind) ||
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
