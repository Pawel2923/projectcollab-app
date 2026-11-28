import {
  SYMFONY_VIOLATION_CODES,
  apiClient as defaultApiClient,
  apiFetch as defaultApiFetch,
  isApiError,
} from "@/shared/api"
import { err, ok, type Result } from "@/shared/result"
import {
  createForbiddenOrganizationError,
  createMemberAlreadyExistsError,
  createOrganizationNotFoundError,
  createOrganizationValidationError,
  createUnexpectedOrganizationError,
  type ArchiveOrganizationError,
  type CreateOrganizationError,
  type InviteOrganizationMemberError,
  type OrganizationError,
} from "../../domain/errors/organization-error"
import type {
  InvitableUser,
  Organization,
  OrganizationMember,
  PaginatedOrganizations,
} from "../../domain/models/organization"
import type {
  ArchiveOrganizationCommand,
  CreateOrganizationCommand,
  InviteOrganizationMemberCommand,
  ListOrganizationsParams,
  OrganizationGatewayPort,
} from "../../domain/ports/organization-gateway.port"
import type {
  ApiHydraCollectionDto,
  ApiOrganizationDto,
  ApiOrganizationMemberDto,
  ApiOrganizationUserSummaryDto,
} from "../dto/organization-api.dto"
import { OrganizationMapper } from "../mappers/organization.mapper"

interface HttpOrganizationGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
  readonly apiFetch?: typeof defaultApiFetch
}

function mapCommonApiError(
  error: unknown,
  fallbackMessage: string
): OrganizationError {
  if (isApiError(error)) {
    if (error.status === 403) {
      return createForbiddenOrganizationError(error.message)
    }
    if (error.status === 404) {
      return createOrganizationNotFoundError(error.message)
    }
    if (error.status === 422) {
      return createOrganizationValidationError(error.violations, error.message)
    }
    return createUnexpectedOrganizationError(error.message)
  }

  if (error instanceof Error) {
    return createUnexpectedOrganizationError(error.message)
  }

  return createUnexpectedOrganizationError(fallbackMessage)
}

function isDuplicateMemberViolation(error: {
  readonly message: string
  readonly violations: readonly {
    readonly propertyPath: string
    readonly message: string
    readonly code?: string
  }[]
}): boolean {
  const hasViolation = error.violations.some(
    (violation) =>
      violation.propertyPath === "member" &&
      (violation.code === SYMFONY_VIOLATION_CODES.UNIQUE_ENTITY_NOT_UNIQUE ||
        /already a member|already exists|już członkiem/i.test(
          violation.message
        ))
  )
  return hasViolation || /already a member|już członkiem/i.test(error.message)
}

export class HttpOrganizationGateway implements OrganizationGatewayPort {
  private readonly client: typeof defaultApiClient
  private readonly fetcher: typeof defaultApiFetch

  constructor(dependencies: HttpOrganizationGatewayDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
    this.fetcher = dependencies.apiFetch ?? defaultApiFetch
  }

  public async listOrganizations(
    params: ListOrganizationsParams
  ): Promise<Result<PaginatedOrganizations, OrganizationError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiOrganizationDto>
      >(
        `/core-api/organizations?page=${params.page}&itemsPerPage=${params.itemsPerPage}`
      )
      return ok(
        OrganizationMapper.toPaginatedOrganizations(
          response,
          params.page,
          params.itemsPerPage
        )
      )
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to load organizations"))
    }
  }

  public async listOrganizationMembers(
    organizationId: number
  ): Promise<Result<readonly OrganizationMember[], OrganizationError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiOrganizationMemberDto>
      >(
        `/core-api/organization_members?organizationId=${organizationId}&pagination=false`
      )
      return ok(OrganizationMapper.toOrganizationMembers(response))
    } catch (error: unknown) {
      return err(
        mapCommonApiError(error, "Failed to load organization members")
      )
    }
  }

  public async listInvitableUsers(): Promise<
    Result<readonly InvitableUser[], OrganizationError>
  > {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiOrganizationUserSummaryDto>
      >("/core-api/users?pagination=false")
      return ok(OrganizationMapper.toInvitableUsers(response))
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to load users"))
    }
  }

  public async createOrganization(
    command: CreateOrganizationCommand
  ): Promise<Result<Organization, CreateOrganizationError>> {
    try {
      const response = await this.fetcher<ApiOrganizationDto>(
        "/core-api/organizations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/ld+json",
          },
          body: {
            name: command.name,
          },
        }
      )
      return ok(OrganizationMapper.toOrganization(response))
    } catch (error: unknown) {
      if (isApiError(error)) {
        if (error.status === 422) {
          return err(
            createOrganizationValidationError(error.violations, error.message)
          )
        }
        if (error.status === 403) {
          return err(createForbiddenOrganizationError(error.message))
        }
        return err(createUnexpectedOrganizationError(error.message))
      }
      return err(
        createUnexpectedOrganizationError(
          error instanceof Error
            ? error.message
            : "Failed to create organization"
        )
      )
    }
  }

  public async archiveOrganization(
    command: ArchiveOrganizationCommand
  ): Promise<Result<void, ArchiveOrganizationError>> {
    try {
      await this.client.patch(
        `/core-api/organizations/${command.organizationId}`,
        {
          isArchived: true,
        }
      )
      return ok()
    } catch (error: unknown) {
      if (isApiError(error)) {
        if (error.status === 403) {
          return err(createForbiddenOrganizationError(error.message))
        }
        if (error.status === 404) {
          return err(createOrganizationNotFoundError(error.message))
        }
        return err(createUnexpectedOrganizationError(error.message))
      }
      return err(
        createUnexpectedOrganizationError(
          error instanceof Error
            ? error.message
            : "Failed to archive organization"
        )
      )
    }
  }

  public async inviteOrganizationMember(
    command: InviteOrganizationMemberCommand
  ): Promise<Result<OrganizationMember, InviteOrganizationMemberError>> {
    try {
      const response = await this.fetcher<ApiOrganizationMemberDto>(
        "/core-api/organization_members",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/ld+json",
          },
          body: {
            organization: `/core-api/organizations/${command.organizationId}`,
            member: `/core-api/users/${command.userId}`,
          },
        }
      )
      return ok(OrganizationMapper.toOrganizationMember(response))
    } catch (error: unknown) {
      if (isApiError(error)) {
        if (error.status === 422) {
          if (isDuplicateMemberViolation(error)) {
            return err(createMemberAlreadyExistsError(error.message))
          }
          return err(
            createOrganizationValidationError(error.violations, error.message)
          )
        }
        if (error.status === 403) {
          return err(createForbiddenOrganizationError(error.message))
        }
        if (error.status === 404) {
          return err(createOrganizationNotFoundError(error.message))
        }
        return err(createUnexpectedOrganizationError(error.message))
      }
      return err(
        createUnexpectedOrganizationError(
          error instanceof Error
            ? error.message
            : "Failed to invite organization member"
        )
      )
    }
  }
}

export const organizationGateway = new HttpOrganizationGateway()
