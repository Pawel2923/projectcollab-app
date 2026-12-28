import {
  apiClient as defaultApiClient,
  apiFetchBlob as defaultApiFetchBlob,
} from "@/shared/api/api-client"
import { isApiError } from "@/shared/api/api-error"
import { err, ok, type Result } from "@/shared/result"
import {
  createAnimatedProfileImageNotSupportedError,
  createInvalidProfileImageAspectRatioError,
  createInvalidProfileImageDimensionsError,
  createInvalidProfileImageTypeError,
  createProfileImageRateLimitedError,
  createProfileImageTooLargeError,
  createUnexpectedProfileImageError,
  type RemoveProfileImageError,
  type UploadProfileImageError,
} from "../../domain/errors/profile-image-error"
import type {
  AccountError,
  AccountOAuthConnection,
  AccountResult,
  PersonalDataExport,
  ProfileImageMetadata,
  UpdatedAccountProfile,
} from "../../domain/models/account"
import type {
  AccountGateway,
  DeleteAccountCommand,
  UpdateProfileCommand,
  UploadProfileImageCommand,
} from "../../domain/ports/account-gateway"
import {
  mapOAuthConnectionsDto,
  mapProfileImageResponseDto,
  mapUpdatedAccountProfileDto,
  type OAuthConnectionsResponseDto,
  type ProfileImageResponseDto,
  type UpdatedAccountProfileDto,
} from "../mappers/account.mapper"

interface HttpAccountGatewayDependencies {
  readonly apiClient?: typeof defaultApiClient
  readonly apiFetchBlob?: typeof defaultApiFetchBlob
}

function toAccountError(error: unknown): AccountError {
  if (isApiError(error)) {
    if (error.status >= 500) {
      return { kind: "server", message: "" }
    }
    const detail =
      typeof error.data === "object" &&
      error.data !== null &&
      "detail" in error.data &&
      typeof (error.data as { detail?: unknown }).detail === "string"
        ? (error.data as { detail: string }).detail
        : error.message
    if (error.status === 422 || error.status === 400) {
      return { kind: "validation", message: detail }
    }
    return { kind: "unexpected", message: detail }
  }
  if (error instanceof TypeError) {
    return { kind: "network", message: "" }
  }
  return {
    kind: "unexpected",
    message: "",
  }
}

function mapUploadProfileImageError(error: unknown): UploadProfileImageError {
  if (isApiError(error)) {
    if (error.status === 413) {
      return createProfileImageTooLargeError(error.message)
    }
    if (error.status === 415) {
      return createInvalidProfileImageTypeError(error.message)
    }
    if (error.status === 429) {
      return createProfileImageRateLimitedError(error.message)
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
        return createProfileImageTooLargeError(error.message)
      case "IMAGE_UNSUPPORTED_TYPE":
      case "IMAGE_EMPTY_FILE":
        return createInvalidProfileImageTypeError(error.message)
      case "IMAGE_INVALID_ASPECT_RATIO":
        return createInvalidProfileImageAspectRatioError(error.message)
      case "IMAGE_DIMENSIONS_TOO_LARGE":
        return createInvalidProfileImageDimensionsError(error.message)
      case "IMAGE_ANIMATED_NOT_SUPPORTED":
        return createAnimatedProfileImageNotSupportedError(error.message)
      default:
        return createUnexpectedProfileImageError(error.message)
    }
  }

  return createUnexpectedProfileImageError(
    error instanceof Error ? error.message : "Failed to upload profile image"
  )
}

export class HttpAccountGateway implements AccountGateway {
  private readonly client: typeof defaultApiClient
  private readonly fetchBlob: typeof defaultApiFetchBlob

  constructor(dependencies: HttpAccountGatewayDependencies = {}) {
    this.client = dependencies.apiClient ?? defaultApiClient
    this.fetchBlob = dependencies.apiFetchBlob ?? defaultApiFetchBlob
  }

  async updateProfile(
    command: UpdateProfileCommand
  ): Promise<AccountResult<UpdatedAccountProfile>> {
    try {
      const dto = await this.client.patch<UpdatedAccountProfileDto>(
        "/users/me",
        command
      )
      return { ok: true, value: mapUpdatedAccountProfileDto(dto) }
    } catch (error) {
      return { ok: false, error: toAccountError(error) }
    }
  }

  async uploadProfileImage(
    command: UploadProfileImageCommand
  ): Promise<Result<ProfileImageMetadata, UploadProfileImageError>> {
    try {
      const formData = new FormData()
      formData.append(
        "file",
        command.file,
        command.fileName ??
          (command.file instanceof File
            ? command.file.name
            : "profile-image.webp")
      )

      const dto = await this.client.post<ProfileImageResponseDto>(
        "/users/me/image",
        formData
      )
      return ok(mapProfileImageResponseDto(dto))
    } catch (error) {
      return err(mapUploadProfileImageError(error))
    }
  }

  async removeProfileImage(): Promise<Result<void, RemoveProfileImageError>> {
    try {
      await this.client.delete("/users/me/image")
      return ok()
    } catch (error) {
      if (isApiError(error)) {
        if (error.status === 429) {
          return err(createProfileImageRateLimitedError(error.message))
        }
        return err(createUnexpectedProfileImageError(error.message))
      }
      return err(
        createUnexpectedProfileImageError(
          error instanceof Error
            ? error.message
            : "Failed to remove profile image"
        )
      )
    }
  }

  async exportPersonalData(): Promise<AccountResult<PersonalDataExport>> {
    try {
      const blob = await this.fetchBlob("/users/me/export")
      const date = new Date().toISOString().slice(0, 10)
      return {
        ok: true,
        value: {
          blob,
          filename: `projectcollab-personal-data-${date}.json`,
        },
      }
    } catch (error) {
      return { ok: false, error: toAccountError(error) }
    }
  }

  async deleteAccount(
    command?: DeleteAccountCommand
  ): Promise<AccountResult<void>> {
    try {
      if (command?.currentPassword) {
        await this.client.delete("/users/me", {
          body: { currentPassword: command.currentPassword },
        })
      } else {
        await this.client.delete("/users/me")
      }
      return { ok: true, value: undefined }
    } catch (error) {
      return { ok: false, error: toAccountError(error) }
    }
  }

  async listOAuthConnections(): Promise<
    AccountResult<readonly AccountOAuthConnection[]>
  > {
    try {
      const dto = await this.client.get<OAuthConnectionsResponseDto>(
        "/users/me/oauth-connections"
      )
      return { ok: true, value: mapOAuthConnectionsDto(dto) }
    } catch (error) {
      return { ok: false, error: toAccountError(error) }
    }
  }
}

export const httpAccountGateway = new HttpAccountGateway()
