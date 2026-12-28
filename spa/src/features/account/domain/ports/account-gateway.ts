import type { Result } from "@/shared/result"
import type {
  RemoveProfileImageError,
  UploadProfileImageError,
} from "../errors/profile-image-error"
import type {
  AccountOAuthConnection,
  AccountResult,
  PersonalDataExport,
  ProfileImageMetadata,
  UpdatedAccountProfile,
} from "../models/account"

export interface UpdateProfileCommand {
  readonly username: string
  readonly email: string
  readonly currentPassword?: string
  readonly locale?: string
}

export interface DeleteAccountCommand {
  readonly currentPassword?: string
}

export interface UploadProfileImageCommand {
  readonly file: Blob
  readonly fileName?: string
}

export interface AccountGateway {
  updateProfile(
    command: UpdateProfileCommand
  ): Promise<AccountResult<UpdatedAccountProfile>>
  uploadProfileImage(
    command: UploadProfileImageCommand
  ): Promise<Result<ProfileImageMetadata, UploadProfileImageError>>
  removeProfileImage(): Promise<Result<void, RemoveProfileImageError>>
  exportPersonalData(): Promise<AccountResult<PersonalDataExport>>
  deleteAccount(command?: DeleteAccountCommand): Promise<AccountResult<void>>
  listOAuthConnections(): Promise<
    AccountResult<readonly AccountOAuthConnection[]>
  >
}
