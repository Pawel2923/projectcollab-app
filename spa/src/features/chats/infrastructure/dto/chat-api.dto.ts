export interface ApiHydraCollectionDto<T> {
  readonly member?: readonly T[]
  readonly "hydra:member"?: readonly T[]
  readonly totalItems?: number
  readonly "hydra:totalItems"?: number
}

export interface ApiChatUserDto {
  readonly "@id"?: string
  readonly id: number
  readonly email: string
  readonly username?: string | null
  readonly imageVersion?: string | null
  readonly imageUrl?: string | null
}

export interface ApiChatRoleDto {
  readonly "@id"?: string
  readonly value?: string | null
}

export interface ApiChatMemberDto {
  readonly "@id"?: string
  readonly id: number
  readonly chat?: string
  readonly member: ApiChatUserDto
  readonly role?: ApiChatRoleDto | null
  readonly joinedAt: string
}

export type ApiChatOrganizationRefDto =
  string | { readonly "@id"?: string; readonly id?: number }

export type ApiChatProjectRefDto =
  string | { readonly "@id"?: string; readonly id?: number } | null

export type ApiChatIssueRefDto =
  | string
  | {
      readonly "@id"?: string
      readonly id?: number
      readonly project?: ApiChatProjectRefDto
    }
  | null

export type ApiChatSprintRefDto =
  | string
  | {
      readonly "@id"?: string
      readonly id?: number
      readonly project?: ApiChatProjectRefDto
    }
  | null

export interface ApiChatDto {
  readonly "@id"?: string
  readonly "@type"?: string
  readonly id: number
  readonly name: string
  readonly type?: string
  readonly organization?: ApiChatOrganizationRefDto
  readonly project?: ApiChatProjectRefDto
  readonly issue?: ApiChatIssueRefDto
  readonly sprint?: ApiChatSprintRefDto
  readonly chatMembers?: readonly (ApiChatMemberDto | string)[]
}

export interface ApiChatMessageSenderDto {
  readonly "@id"?: string
  readonly member?: ApiChatUserDto | null
}

export type ApiChatMessageParentDto =
  string | { readonly "@id"?: string | null } | null

export interface ApiChatSystemPayloadDto {
  readonly userId?: number | null
  readonly username?: string | null
  readonly email?: string | null
}

export interface ApiChatMessageDto {
  readonly "@id"?: string
  readonly id: number
  readonly content: string
  readonly chat: string
  readonly sender?: string | ApiChatMessageSenderDto | null
  readonly senderUser?: ApiChatUserDto | null
  readonly systemType?: string | null
  readonly systemPayload?: ApiChatSystemPayloadDto | null
  readonly createdAt: string
  readonly updatedAt?: string | null
  readonly isDeleted?: boolean
  readonly parent?: ApiChatMessageParentDto
}
