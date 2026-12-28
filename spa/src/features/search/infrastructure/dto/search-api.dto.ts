export interface ApiSearchIssueDto {
  readonly id?: unknown
  readonly title?: unknown
  readonly key?: unknown
  readonly type?: unknown
  readonly projectName?: unknown
  readonly projectId?: unknown
  readonly organizationId?: unknown
}

export interface ApiSearchProjectDto {
  readonly id?: unknown
  readonly name?: unknown
  readonly organizationName?: unknown
  readonly organizationId?: unknown
}

export interface ApiSearchOrganizationDto {
  readonly id?: unknown
  readonly name?: unknown
}

export interface ApiSearchChatDto {
  readonly id?: unknown
  readonly name?: unknown
  readonly organizationId?: unknown
  readonly organizationName?: unknown
}

export interface ApiSearchUserDto {
  readonly id?: unknown
  readonly email?: unknown
  readonly username?: unknown
}

export interface ApiSearchResultDto {
  readonly "@context"?: string
  readonly "@id"?: string
  readonly "@type"?: string
  readonly issues?: readonly ApiSearchIssueDto[]
  readonly projects?: readonly ApiSearchProjectDto[]
  readonly organizations?: readonly ApiSearchOrganizationDto[]
  readonly chats?: readonly ApiSearchChatDto[]
  readonly users?: readonly ApiSearchUserDto[]
}
