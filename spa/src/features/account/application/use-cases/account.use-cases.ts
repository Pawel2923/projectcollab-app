import type { Result } from "@/shared/result"
import type {
  RemoveProfileImageError,
  UploadProfileImageError,
} from "../../domain/errors/profile-image-error"
import type { ProfileImageMetadata } from "../../domain/models/account"
import type {
  AccountGateway,
  DeleteAccountCommand,
  UpdateProfileCommand,
  UploadProfileImageCommand,
} from "../../domain/ports/account-gateway"
import { validateProfileImageBlob } from "../../domain/services/profile-image-validation"

export function createUpdateProfileUseCase(gateway: AccountGateway) {
  return {
    execute(command: UpdateProfileCommand) {
      return gateway.updateProfile({
        username: command.username.trim(),
        email: command.email.trim(),
        ...(command.currentPassword
          ? { currentPassword: command.currentPassword }
          : {}),
        ...(command.locale ? { locale: command.locale } : {}),
      })
    },
  }
}

export function createUploadProfileImageUseCase(gateway: AccountGateway) {
  return {
    async execute(
      command: UploadProfileImageCommand
    ): Promise<Result<ProfileImageMetadata, UploadProfileImageError>> {
      const validation = validateProfileImageBlob(command.file)
      if (!validation.ok) {
        return validation
      }

      return gateway.uploadProfileImage(command)
    },
  }
}

export function createRemoveProfileImageUseCase(gateway: AccountGateway) {
  return {
    execute(): Promise<Result<void, RemoveProfileImageError>> {
      return gateway.removeProfileImage()
    },
  }
}

export function createExportPersonalDataUseCase(gateway: AccountGateway) {
  return {
    execute() {
      return gateway.exportPersonalData()
    },
  }
}

export function createDeleteAccountUseCase(gateway: AccountGateway) {
  return {
    execute(command?: DeleteAccountCommand) {
      if (command?.currentPassword) {
        return gateway.deleteAccount({
          currentPassword: command.currentPassword,
        })
      }
      return gateway.deleteAccount()
    },
  }
}

export function createListOAuthConnectionsUseCase(gateway: AccountGateway) {
  return {
    execute() {
      return gateway.listOAuthConnections()
    },
  }
}
