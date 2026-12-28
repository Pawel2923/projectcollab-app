import type { UtcIsoString } from "@/shared/datetime"

export interface User {
  readonly id: number
  readonly email: string
  readonly roles: readonly string[]
  readonly username?: string
  readonly registeredAt?: UtcIsoString
  readonly isVerified?: boolean
  readonly hasPassword?: boolean
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export type UserLike = {
  readonly username?: string
  readonly email?: string
}
