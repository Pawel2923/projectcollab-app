export interface ApiHydraCollectionDto<T> {
  readonly "@context"?: string
  readonly "@id"?: string
  readonly "@type"?: string
  readonly member?: readonly T[]
  readonly "hydra:member"?: readonly T[]
  readonly totalItems?: number
  readonly "hydra:totalItems"?: number
}

export interface ApiIssueUserDto {
  readonly "@id"?: string
  readonly id?: number
  readonly email: string
  readonly username?: string | null
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ApiIssueStatusDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id?: number
  readonly value: string
  readonly project?: string | { readonly "@id"?: string; readonly id?: number }
}

export interface ApiIssueTypeDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id?: number
  readonly value: string
  readonly project?: string | { readonly "@id"?: string; readonly id?: number }
}

export interface ApiResolutionDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id?: number
  readonly value: string
  readonly project?: string | { readonly "@id"?: string; readonly id?: number }
}

export interface ApiSprintDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id?: number
  readonly name: string
  readonly goal?: string | null
  readonly status?: string | null
  readonly isArchived?: boolean
  readonly startDate?: string | null
  readonly endDate?: string | null
  readonly createdAt?: string | null
  readonly updatedAt?: string | null
  readonly project?: string | { readonly "@id"?: string; readonly id?: number }
}

export interface ApiIssueReferenceDto {
  readonly "@id"?: string
  readonly id?: number
  readonly key?: string
  readonly title?: string
  readonly isArchived?: boolean
}

export interface ApiAttachmentDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id?: number
  readonly type: string
  readonly path: string
  readonly originalName?: string
  readonly pendingScan?: boolean
  readonly uploadedAt: string
}

export interface ApiIssueSprintDto {
  readonly "@id"?: string
  readonly id?: number
  readonly sprint?: string | { readonly "@id"?: string; readonly id?: number }
  readonly isArchived?: boolean
}

export interface ApiIssueDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly key: string
  readonly title: string
  readonly description?: string | null
  readonly status:
    | string
    | {
        readonly "@id"?: string
        readonly id?: number
        readonly value?: string
      }
  readonly type?:
    | string
    | {
        readonly "@id"?: string
        readonly id?: number
        readonly value?: string
      }
    | null
  readonly resolution?:
    | string
    | {
        readonly "@id"?: string
        readonly id?: number
        readonly value?: string
      }
    | null
  readonly priority?: string | null
  readonly estimated?: number | null
  readonly loggedTime?: number | null
  readonly startDate?: string | null
  readonly endDate?: string | null
  readonly createdAt: string
  readonly updatedAt?: string | null
  readonly project?: string | { readonly "@id"?: string; readonly id?: number }
  readonly reporter?: string | ApiIssueUserDto | null
  readonly assignees?: readonly (string | ApiIssueUserDto)[]
  readonly parentIssue?: string | ApiIssueReferenceDto | null
  readonly children?: readonly (string | ApiIssueReferenceDto)[]
  readonly relatedIssues?: readonly (string | ApiIssueReferenceDto)[]
  readonly relatedByIssues?: readonly (string | ApiIssueReferenceDto)[]
  readonly issueSprints?: readonly (string | ApiIssueSprintDto)[]
  readonly attachments?: readonly ApiAttachmentDto[]
  readonly isArchived?: boolean
}

export interface ApiCommentDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id?: number
  readonly content: string
  readonly createdAt: string
  readonly updatedAt?: string | null
  readonly isArchived?: boolean
  readonly commenter?: string | ApiIssueUserDto | null
}
