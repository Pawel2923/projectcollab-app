export type ApiResourceRefDto =
  | string
  | {
      readonly "@id"?: string
      readonly id?: number
      readonly name?: string
    }
  | null

export interface ApiMentionProjectDto {
  readonly "@id"?: string
  readonly id: number
  readonly name: string
  readonly isArchived?: boolean
  readonly organization?: ApiResourceRefDto
}

export interface ApiMentionIssueDto {
  readonly "@id"?: string
  readonly id: number
  readonly key: string
  readonly title?: string | null
  readonly project?: ApiResourceRefDto
}

export interface ApiMentionSprintDto {
  readonly "@id"?: string
  readonly id: number
  readonly name: string
  readonly startDate?: string | null
  readonly endDate?: string | null
  readonly project?: ApiResourceRefDto
}
