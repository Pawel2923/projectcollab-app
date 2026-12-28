export interface ApiUserDto {
  readonly "@id": string
  readonly "@type": string
  readonly "@context"?: string
  readonly id: number
  readonly email: string
  readonly roles: readonly string[]
  readonly username?: string
  readonly registeredAt?: string
  readonly isVerified?: boolean
  readonly hasPassword?: boolean
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ApiOAuthProvidersDto {
  readonly "@context"?: string
  readonly "@id"?: string
  readonly "@type"?: string
  readonly providers: readonly string[]
  readonly lastSyncedAt?: string | null
}
