export interface UpdatedAccountProfile {
  readonly id: number
  readonly email: string
  readonly username: string
  readonly roles: readonly string[]
  readonly registeredAt: string
  readonly isVerified: boolean
  readonly hasPassword?: boolean
  readonly emailChanged: boolean
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ProfileImageMetadata {
  readonly id: number
  readonly imageVersion: string
  readonly imageUrl: string
}

export interface AccountOAuthConnection {
  readonly provider: string
  readonly providerEmail: string | null
  readonly lastSyncedAt: string | null
  readonly needsReauth: boolean
}

export interface PersonalDataExport {
  readonly blob: Blob
  readonly filename: string
}

export type AccountError =
  | { readonly kind: "validation"; readonly message: string }
  | { readonly kind: "network"; readonly message: string }
  | { readonly kind: "server"; readonly message: string }
  | { readonly kind: "unexpected"; readonly message: string }

export type AccountResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: AccountError }
