import type {
  AccountOAuthConnection,
  ProfileImageMetadata,
  UpdatedAccountProfile,
} from "../../domain/models/account"

export interface UpdatedAccountProfileDto {
  readonly id?: unknown
  readonly email?: unknown
  readonly username?: unknown
  readonly roles?: unknown
  readonly registeredAt?: unknown
  readonly isVerified?: unknown
  readonly hasPassword?: unknown
  readonly emailChanged?: unknown
  readonly imageVersion?: unknown
  readonly imageUrl?: unknown
}

export interface ProfileImageResponseDto {
  readonly id: number
  readonly imageVersion: string
  readonly imageUrl: string
}

export interface OAuthConnectionsResponseDto {
  readonly connections?: readonly {
    readonly provider?: unknown
    readonly providerEmail?: unknown
    readonly lastSyncedAt?: unknown
    readonly needsReauth?: unknown
  }[]
}

export function mapUpdatedAccountProfileDto(
  dto: UpdatedAccountProfileDto
): UpdatedAccountProfile {
  return {
    id: typeof dto.id === "number" ? dto.id : Number(dto.id ?? 0),
    email: typeof dto.email === "string" ? dto.email : "",
    username: typeof dto.username === "string" ? dto.username : "",
    roles: Array.isArray(dto.roles)
      ? dto.roles.filter((r): r is string => typeof r === "string")
      : [],
    registeredAt: typeof dto.registeredAt === "string" ? dto.registeredAt : "",
    isVerified: Boolean(dto.isVerified),
    ...(typeof dto.hasPassword === "boolean"
      ? { hasPassword: dto.hasPassword }
      : {}),
    emailChanged: Boolean(dto.emailChanged),
    ...(dto.imageVersion !== undefined
      ? {
          imageVersion:
            typeof dto.imageVersion === "string" ? dto.imageVersion : null,
        }
      : {}),
    ...(dto.imageUrl !== undefined
      ? { imageUrl: typeof dto.imageUrl === "string" ? dto.imageUrl : null }
      : {}),
  }
}

export function mapProfileImageResponseDto(
  dto: ProfileImageResponseDto
): ProfileImageMetadata {
  return Object.freeze({
    id: dto.id,
    imageVersion: dto.imageVersion,
    imageUrl: dto.imageUrl,
  })
}

export function mapOAuthConnectionsDto(
  dto: OAuthConnectionsResponseDto
): readonly AccountOAuthConnection[] {
  if (!Array.isArray(dto.connections)) {
    return []
  }

  return dto.connections
    .filter((item) => typeof item.provider === "string")
    .map((item) => ({
      provider: item.provider as string,
      providerEmail:
        typeof item.providerEmail === "string" ? item.providerEmail : null,
      lastSyncedAt:
        typeof item.lastSyncedAt === "string" ? item.lastSyncedAt : null,
      needsReauth: Boolean(item.needsReauth),
    }))
}
