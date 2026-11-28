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
  type RemoveOrganizationMemberError,
  type UpdateOrganizationError,
  type UpdateOrganizationMemberRoleError,
} from "../../domain/errors/organization-error"
import type {
  InvitableUser,
  Organization,
  OrganizationChatsOverview,
  OrganizationMember,
  OrganizationProjectsOverview,
  OrganizationRoleValue,
  PaginatedOrganizations,
} from "../../domain/models/organization"
import type {
  ArchiveOrganizationCommand,
  CreateOrganizationCommand,
  InviteOrganizationMemberCommand,
  ListOrganizationsParams,
  OrganizationGatewayPort,
  RemoveOrganizationMemberCommand,
  UpdateOrganizationCommand,
  UpdateOrganizationMemberRoleCommand,
} from "../../domain/ports/organization-gateway.port"
import type {
  ApiHydraCollectionDto,
  ApiOrganizationChatDto,
  ApiOrganizationDto,
  ApiOrganizationMemberDto,
  ApiOrganizationProjectDto,
  ApiOrganizationRoleDto,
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
  private roleIriMapPromise: Promise<
    ReadonlyMap<OrganizationRoleValue, string>
  > | null = null

  constructor(dependencies: HttpOrganizationGatewayDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
    this.fetcher = dependencies.apiFetch ?? defaultApiFetch
  }

  public async getOrganization(
    organizationId: number
  ): Promise<Result<Organization, OrganizationError>> {
    try {
      const response = await this.client.get<ApiOrganizationDto>(
        `/core-api/organizations/${organizationId}`
      )
      return ok(OrganizationMapper.toOrganization(response))
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to load organization"))
    }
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

  public async listOrganizationRecentProjects(
    organizationId: number,
    limit: number = 6
  ): Promise<Result<OrganizationProjectsOverview, OrganizationError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiOrganizationProjectDto>
      >(
        `/core-api/projects?organizationId=${organizationId}&page=1&itemsPerPage=${limit}&order%5Bid%5D=desc`
      )
      return ok(OrganizationMapper.toOrganizationProjectsOverview(response))
    } catch (error: unknown) {
      return err(
        mapCommonApiError(error, "Failed to load organization projects")
      )
    }
  }

  public async listOrganizationRecentChats(
    organizationId: number,
    limit: number = 5
  ): Promise<Result<OrganizationChatsOverview, OrganizationError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiOrganizationChatDto>
      >(
        `/core-api/chats?organizationId=${organizationId}&page=1&itemsPerPage=${limit}&order%5BlastMessageAt%5D=desc`
      )
      return ok(OrganizationMapper.toOrganizationChatsOverview(response))
    } catch (error: unknown) {
      return err(mapCommonApiError(error, "Failed to load organization chats"))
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

  public async updateOrganization(
    command: UpdateOrganizationCommand
  ): Promise<Result<Organization, UpdateOrganizationError>> {
    try {
      const response = await this.client.patch<ApiOrganizationDto>(
        `/core-api/organizations/${command.organizationId}`,
        {
          name: command.name,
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
        if (error.status === 404) {
          return err(createOrganizationNotFoundError(error.message))
        }
        return err(createUnexpectedOrganizationError(error.message))
      }
      return err(
        createUnexpectedOrganizationError(
          error instanceof Error
            ? error.message
            : "Failed to update organization"
        )
      )
    }
  }

  public async updateOrganizationMemberRole(
    command: UpdateOrganizationMemberRoleCommand
  ): Promise<Result<OrganizationMember, UpdateOrganizationMemberRoleError>> {
    try {
      const roleIriMap = await this.getOrganizationRoleIriMap()
      const roleIri = roleIriMap.get(command.role)
      if (!roleIri) {
        return err(
          createOrganizationNotFoundError(`Role ${command.role} not found`)
        )
      }

      const response = await this.client.patch<ApiOrganizationMemberDto>(
        `/core-api/organization_members/${command.memberId}`,
        {
          role: roleIri,
        }
      )
      return ok(OrganizationMapper.toOrganizationMember(response))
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
        if (error.status === 404) {
          return err(createOrganizationNotFoundError(error.message))
        }
        return err(createUnexpectedOrganizationError(error.message))
      }
      return err(
        createUnexpectedOrganizationError(
          error instanceof Error
            ? error.message
            : "Failed to update organization member role"
        )
      )
    }
  }

  public async removeOrganizationMember(
    command: RemoveOrganizationMemberCommand
  ): Promise<Result<void, RemoveOrganizationMemberError>> {
    try {
      await this.client.delete(
        `/core-api/organization_members/${command.memberId}`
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
            : "Failed to remove organization member"
        )
      )
    }
  }

  private async getOrganizationRoleIriMap(): Promise<
    ReadonlyMap<OrganizationRoleValue, string>
  > {
    if (!this.roleIriMapPromise) {
      this.roleIriMapPromise = this.fetchOrganizationRoleIriMap().catch(
        (error: unknown) => {
          this.roleIriMapPromise = null
          throw error
        }
      )
    }

    return this.roleIriMapPromise
  }

  private async fetchOrganizationRoleIriMap(): Promise<
    ReadonlyMap<OrganizationRoleValue, string>
  > {
    const response = await this.client.get<
      ApiHydraCollectionDto<ApiOrganizationRoleDto>
    >("/core-api/organization_roles?pagination=false")
    const items = response.member ?? response["hydra:member"] ?? []
    const roleMap = new Map<OrganizationRoleValue, string>()

    for (const item of items) {
      const iri =
        item["@id"] ??
        (typeof item.id === "number"
          ? `/core-api/organization_roles/${item.id}`
          : undefined)
      if (
        iri &&
        (item.value === "CREATOR" ||
          item.value === "ADMIN" ||
          item.value === "MEMBER")
      ) {
        roleMap.set(item.value, iri)
      }
    }

    return roleMap
  }
}

export const organizationGateway = new HttpOrganizationGateway()
