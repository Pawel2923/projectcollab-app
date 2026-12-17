import { apiClient, apiFetchBlob } from "@/shared/api/api-client"
import { isApiError } from "@/shared/api/api-error"
import type {
  AccountError,
  AccountOAuthConnection,
  AccountResult,
  PersonalDataExport,
  UpdatedAccountProfile,
} from "../../domain/models/account"
import type {
  AccountGateway,
  UpdateProfileCommand,
} from "../../domain/ports/account-gateway"
import {
  mapOAuthConnectionsDto,
  mapUpdatedAccountProfileDto,
  type OAuthConnectionsResponseDto,
  type UpdatedAccountProfileDto,
} from "../mappers/account.mapper"

function toAccountError(error: unknown): AccountError {
  if (isApiError(error)) {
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
  return {
    kind: "unexpected",
    message: error instanceof Error ? error.message : "Unexpected error",
  }
}

export class HttpAccountGateway implements AccountGateway {
  async updateProfile(
    command: UpdateProfileCommand
  ): Promise<AccountResult<UpdatedAccountProfile>> {
    try {
      const dto = await apiClient.patch<UpdatedAccountProfileDto>(
        "/users/me",
        command
      )
      return { ok: true, value: mapUpdatedAccountProfileDto(dto) }
    } catch (error) {
      return { ok: false, error: toAccountError(error) }
    }
  }

  async exportPersonalData(): Promise<AccountResult<PersonalDataExport>> {
    try {
      const blob = await apiFetchBlob("/users/me/export")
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

  async deleteAccount(): Promise<AccountResult<void>> {
    try {
      await apiClient.delete("/users/me")
      return { ok: true, value: undefined }
    } catch (error) {
      return { ok: false, error: toAccountError(error) }
    }
  }

  async listOAuthConnections(): Promise<
    AccountResult<readonly AccountOAuthConnection[]>
  > {
    try {
      const dto = await apiClient.get<OAuthConnectionsResponseDto>(
        "/users/me/oauth-connections"
      )
      return { ok: true, value: mapOAuthConnectionsDto(dto) }
    } catch (error) {
      return { ok: false, error: toAccountError(error) }
    }
  }
}

export const httpAccountGateway = new HttpAccountGateway()
