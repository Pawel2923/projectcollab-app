import type {
  AccountGateway,
  UpdateProfileCommand,
} from "../../domain/ports/account-gateway"

export function createUpdateProfileUseCase(gateway: AccountGateway) {
  return {
    execute(command: UpdateProfileCommand) {
      return gateway.updateProfile({
        username: command.username.trim(),
        email: command.email.trim(),
        ...(command.locale ? { locale: command.locale } : {}),
      })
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
    execute() {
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
