import type {
  AccountOAuthConnection,
  UpdatedAccountProfile,
} from "../../domain/models/account"

export interface UpdatedAccountProfileDto {
  readonly id?: unknown
  readonly email?: unknown
  readonly username?: unknown
  readonly roles?: unknown
  readonly registeredAt?: unknown
  readonly isVerified?: unknown
  readonly emailChanged?: unknown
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
    emailChanged: Boolean(dto.emailChanged),
  }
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
