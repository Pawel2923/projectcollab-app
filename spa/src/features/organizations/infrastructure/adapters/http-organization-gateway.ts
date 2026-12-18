import {
  apiClient as defaultApiClient,
  apiFetch as defaultApiFetch,
  isApiError,
} from "@/shared/api"
import { err, ok, type Result } from "@/shared/result"
import {
  createAnimatedImageNotSupportedError,
  createForbiddenOrganizationError,
  createImageTooLargeError,
  createInvalidImageAspectRatioError,
  createInvalidImageDimensionsError,
  createInvalidImageTypeError,
  createInvitationExpiredError,
  createInvitationMaxUsesReachedError,
  createInvitationNotFoundError,
  createInvitationRevokedError,
  createMemberAlreadyExistsError,
  createMemberBlockedError,
  createOrganizationNotFoundError,
  createOrganizationValidationError,
  createTooManyRequestsOrganizationError,
  createUnexpectedOrganizationError,
  type AcceptOrganizationInvitationError,
  type ArchiveOrganizationError,
  type CreateOrganizationError,
  type CreateOrganizationInvitationError,
  type OrganizationError,
  type PreviewOrganizationInvitationError,
  type RemoveOrganizationImageError,
  type RemoveOrganizationMemberError,
  type RevokeOrganizationInvitationError,
  type UpdateOrganizationError,
  type UpdateOrganizationMemberRoleError,
  type UploadOrganizationImageError,
} from "../../domain/errors/organization-error"
import type {
  Organization,
  OrganizationChatsOverview,
  OrganizationImageMetadata,
  OrganizationMember,
  OrganizationProjectsOverview,
  OrganizationRoleValue,
  PaginatedOrganizations,
} from "../../domain/models/organization"
import type {
  AcceptedOrganizationInvitation,
  OrganizationInvitation,
  OrganizationInvitationPreview,
} from "../../domain/models/organization-invitation"
import type {
  AcceptOrganizationInvitationCommand,
  ArchiveOrganizationCommand,
  CreateOrganizationCommand,
  CreateOrganizationInvitationCommand,
  ListOrganizationsParams,
  OrganizationGatewayPort,
  RemoveOrganizationImageCommand,
  RemoveOrganizationMemberCommand,
  RevokeOrganizationInvitationCommand,
  UpdateOrganizationCommand,
  UpdateOrganizationMemberRoleCommand,
  UploadOrganizationImageCommand,
} from "../../domain/ports/organization-gateway.port"
import type {
  ApiAcceptedOrganizationInvitationDto,
  ApiHydraCollectionDto,
  ApiOrganizationChatDto,
  ApiOrganizationDto,
  ApiOrganizationImageResponseDto,
  ApiOrganizationInvitationDto,
  ApiOrganizationInvitationPreviewDto,
  ApiOrganizationMemberDto,
  ApiOrganizationProjectDto,
  ApiOrganizationRoleDto,
} from "../dto/organization-api.dto"
import { OrganizationMapper } from "../mappers/organization.mapper"

interface HttpOrganizationGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
  readonly apiFetch?: typeof defaultApiFetch
}

function mapUploadImageError(error: unknown): UploadOrganizationImageError {
  if (isApiError(error)) {
    if (error.status === 403) {
      return createForbiddenOrganizationError(error.message)
    }
    if (error.status === 404) {
      return createOrganizationNotFoundError(error.message)
    }
    if (error.status === 413) {
      return createImageTooLargeError(error.message)
    }
    if (error.status === 415) {
      return createInvalidImageTypeError(error.message)
    }
    if (error.status === 429) {
      return createTooManyRequestsOrganizationError(error.message)
    }

    const bodyErrorCode =
      typeof error.data === "object" &&
      error.data !== null &&
      "error" in error.data &&
      typeof (error.data as { error?: unknown }).error === "string"
        ? (error.data as { error: string }).error
        : undefined

    switch (bodyErrorCode) {
      case "IMAGE_FILE_TOO_LARGE":
        return createImageTooLargeError(error.message)
      case "IMAGE_UNSUPPORTED_TYPE":
      case "IMAGE_EMPTY_FILE":
        return createInvalidImageTypeError(error.message)
      case "IMAGE_INVALID_ASPECT_RATIO":
        return createInvalidImageAspectRatioError(error.message)
      case "IMAGE_DIMENSIONS_TOO_LARGE":
        return createInvalidImageDimensionsError(error.message)
      case "IMAGE_ANIMATED_NOT_SUPPORTED":
        return createAnimatedImageNotSupportedError(error.message)
      default:
        return createUnexpectedOrganizationError(error.message)
    }
  }

  return createUnexpectedOrganizationError(
    error instanceof Error
      ? error.message
      : "Failed to upload organization image"
  )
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
    if (error.status === 429) {
      return createTooManyRequestsOrganizationError(error.message)
    }
    return createUnexpectedOrganizationError(error.message)
  }

  if (error instanceof Error) {
    return createUnexpectedOrganizationError(error.message)
  }

  return createUnexpectedOrganizationError(fallbackMessage)
}

function findInvitationStatusViolationError(
  violations: readonly {
    readonly propertyPath: string
    readonly message: string
    readonly code?: string
  }[]
): PreviewOrganizationInvitationError | null {
  for (const violation of violations) {
    switch (violation.code) {
      case "INVITATION_EXPIRED":
        return createInvitationExpiredError(violation.message)
      case "INVITATION_REVOKED":
        return createInvitationRevokedError(violation.message)
      case "INVITATION_MAX_USES_REACHED":
        return createInvitationMaxUsesReachedError(violation.message)
      default:
        break
    }
  }

  return null
}

function mapPreviewInvitationViolationError(error: {
  readonly message: string
  readonly violations: readonly {
    readonly propertyPath: string
    readonly message: string
    readonly code?: string
  }[]
}): PreviewOrganizationInvitationError {
  return (
    findInvitationStatusViolationError(error.violations) ??
    createUnexpectedOrganizationError(error.message)
  )
}

function mapAcceptInvitationViolationError(error: {
  readonly message: string
  readonly violations: readonly {
    readonly propertyPath: string
    readonly message: string
    readonly code?: string
  }[]
}): AcceptOrganizationInvitationError {
  const statusError = findInvitationStatusViolationError(error.violations)
  if (statusError) {
    return statusError
  }

  for (const violation of error.violations) {
    switch (violation.code) {
      case "ALREADY_ORGANIZATION_MEMBER":
        return createMemberAlreadyExistsError(violation.message)
      case "MEMBER_BLOCKED":
        return createMemberBlockedError(violation.message)
      default:
        break
    }
  }

  return createOrganizationValidationError(error.violations, error.message)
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

  public async listOrganizationInvitations(
    organizationId: number
  ): Promise<Result<readonly OrganizationInvitation[], OrganizationError>> {
    try {
      const response = await this.client.get<
        ApiHydraCollectionDto<ApiOrganizationInvitationDto>
      >(`/core-api/organization_invitations?organizationId=${organizationId}`)
      return ok(OrganizationMapper.toOrganizationInvitations(response))
    } catch (error: unknown) {
      return err(
        mapCommonApiError(error, "Failed to load organization invitations")
      )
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

  public async createOrganizationInvitation(
    command: CreateOrganizationInvitationCommand
  ): Promise<
    Result<OrganizationInvitation, CreateOrganizationInvitationError>
  > {
    try {
      const response = await this.fetcher<ApiOrganizationInvitationDto>(
        "/core-api/organization_invitations",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/ld+json",
          },
          body: {
            organizationId: command.organizationId,
            expiresInHours: command.expiresInHours,
            maxUses: command.maxUses,
          },
        }
      )
      return ok(OrganizationMapper.toOrganizationInvitation(response))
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
            : "Failed to create organization invitation"
        )
      )
    }
  }

  public async revokeOrganizationInvitation(
    command: RevokeOrganizationInvitationCommand
  ): Promise<Result<void, RevokeOrganizationInvitationError>> {
    try {
      await this.client.delete(
        `/core-api/organization_invitations/${command.invitationId}`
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
            : "Failed to revoke organization invitation"
        )
      )
    }
  }

  public async previewOrganizationInvitation(
    code: string
  ): Promise<
    Result<OrganizationInvitationPreview, PreviewOrganizationInvitationError>
  > {
    try {
      const response =
        await this.client.get<ApiOrganizationInvitationPreviewDto>(
          `/core-api/organization_invitations/preview/${encodeURIComponent(code)}`
        )
      return ok(OrganizationMapper.toOrganizationInvitationPreview(response))
    } catch (error: unknown) {
      if (isApiError(error)) {
        if (error.status === 422) {
          return err(mapPreviewInvitationViolationError(error))
        }
        if (error.status === 404) {
          return err(createInvitationNotFoundError(error.message))
        }
        if (error.status === 429) {
          return err(createTooManyRequestsOrganizationError(error.message))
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
            : "Failed to preview organization invitation"
        )
      )
    }
  }

  public async acceptOrganizationInvitation(
    command: AcceptOrganizationInvitationCommand
  ): Promise<
    Result<AcceptedOrganizationInvitation, AcceptOrganizationInvitationError>
  > {
    try {
      const response = await this.fetcher<ApiAcceptedOrganizationInvitationDto>(
        "/core-api/organization_invitations/accept",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/ld+json",
          },
          body: {
            code: command.code,
          },
        }
      )
      return ok(OrganizationMapper.toAcceptedOrganizationInvitation(response))
    } catch (error: unknown) {
      if (isApiError(error)) {
        if (error.status === 422) {
          return err(mapAcceptInvitationViolationError(error))
        }
        if (error.status === 404) {
          return err(createInvitationNotFoundError(error.message))
        }
        if (error.status === 429) {
          return err(createTooManyRequestsOrganizationError(error.message))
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
            : "Failed to accept organization invitation"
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

  public async uploadOrganizationImage(
    command: UploadOrganizationImageCommand
  ): Promise<Result<OrganizationImageMetadata, UploadOrganizationImageError>> {
    try {
      const formData = new FormData()
      formData.append(
        "file",
        command.file,
        command.fileName ??
          (command.file instanceof File ? command.file.name : "image.webp")
      )

      const response =
        await this.client.post<ApiOrganizationImageResponseDto>(
          `/core-api/organizations/${command.organizationId}/image`,
          formData
        )

      return ok(
        Object.freeze({
          id: response.id,
          imageVersion: response.imageVersion,
          imageUrl: response.imageUrl,
        })
      )
    } catch (error: unknown) {
      return err(mapUploadImageError(error))
    }
  }

  public async removeOrganizationImage(
    command: RemoveOrganizationImageCommand
  ): Promise<Result<void, RemoveOrganizationImageError>> {
    try {
      await this.client.delete(
        `/core-api/organizations/${command.organizationId}/image`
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
        if (error.status === 429) {
          return err(createTooManyRequestsOrganizationError(error.message))
        }
        return err(createUnexpectedOrganizationError(error.message))
      }
      return err(
        createUnexpectedOrganizationError(
          error instanceof Error
            ? error.message
            : "Failed to remove organization image"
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
