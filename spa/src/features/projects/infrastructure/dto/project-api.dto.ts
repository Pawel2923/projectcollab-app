export interface ApiHydraCollectionDto<T> {
  readonly "@context"?: string
  readonly "@id"?: string
  readonly "@type"?: string
  readonly member?: readonly T[]
  readonly "hydra:member"?: readonly T[]
  readonly totalItems?: number
  readonly "hydra:totalItems"?: number
}

export interface ApiProjectUserSummaryDto {
  readonly "@id"?: string
  readonly id?: number
  readonly email: string
  readonly username?: string | null
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ApiProjectRoleDto {
  readonly "@id"?: string
  readonly id?: number
  readonly value: string
}

export interface ApiProjectDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly name: string
  readonly isArchived?: boolean
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
  readonly organization?:
    | string
    | {
        readonly "@id"?: string
        readonly id?: number
      }
  readonly projectMembers?: readonly unknown[]
}

export interface ApiProjectImageResponseDto {
  readonly id: number
  readonly imageVersion: string
  readonly imageUrl: string
}

export interface ApiProjectMemberDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly project:
    | string
    | {
        readonly "@id"?: string
        readonly id?: number
      }
  readonly member: ApiProjectUserSummaryDto
  readonly role?: ApiProjectRoleDto | null
  readonly isBlocked?: boolean
  readonly joinedAt: string
}

export interface ApiProjectIssueStatusDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id?: number
  readonly value: string
}

export interface ApiProjectIssueSprintDto {
  readonly "@id"?: string
  readonly id?: number
  readonly sprint?:
    | string
    | {
        readonly "@id"?: string
        readonly id?: number
      }
  readonly isArchived?: boolean
}

export interface ApiProjectSprintDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id?: number
  readonly name: string
  readonly isArchived?: boolean
  readonly startDate?: string | null
  readonly endDate?: string | null
}

export interface ApiProjectIssueDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly key: string
  readonly title: string
  readonly status:
    | string
    | {
        readonly "@id"?: string
        readonly id?: number
        readonly value?: string
      }
  readonly priority?: string | null
  readonly estimated?: number | null
  readonly loggedTime?: number | null
  readonly startDate?: string | null
  readonly endDate?: string | null
  readonly issueSprints?: readonly (string | ApiProjectIssueSprintDto)[]
}
