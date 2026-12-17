import type {
  AccountOAuthConnection,
  AccountResult,
  PersonalDataExport,
  UpdatedAccountProfile,
} from "../models/account"

export interface UpdateProfileCommand {
  readonly username: string
  readonly email: string
  readonly locale?: string
}

export interface AccountGateway {
  updateProfile(
    command: UpdateProfileCommand
  ): Promise<AccountResult<UpdatedAccountProfile>>
  exportPersonalData(): Promise<AccountResult<PersonalDataExport>>
  deleteAccount(): Promise<AccountResult<void>>
  listOAuthConnections(): Promise<
    AccountResult<readonly AccountOAuthConnection[]>
  >
}
