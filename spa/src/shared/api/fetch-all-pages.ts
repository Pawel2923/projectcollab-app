export const MAX_COLLECTION_PAGE_SIZE = 200
export const DEFAULT_MAX_COLLECTION_PAGES = 25

export interface HydraViewDto {
  readonly next?: string
  readonly "hydra:next"?: string
}

export interface HydraCollectionPageDto<TDto> {
  readonly member?: readonly TDto[]
  readonly "hydra:member"?: readonly TDto[]
  readonly totalItems?: number
  readonly "hydra:totalItems"?: number
  readonly view?: HydraViewDto
  readonly "hydra:view"?: HydraViewDto
}

export interface HydraPageClient {
  get<T>(endpoint: string): Promise<T>
}

export interface FetchAllHydraPagesOptions {
  readonly itemsPerPage?: number
  readonly maxPages?: number
}

function buildPageEndpoint(
  baseEndpoint: string,
  page: number,
  itemsPerPage: number
): string {
  const queryIndex = baseEndpoint.indexOf("?")
  const pathname =
    queryIndex === -1 ? baseEndpoint : baseEndpoint.slice(0, queryIndex)
  const rawQuery = queryIndex === -1 ? "" : baseEndpoint.slice(queryIndex + 1)

  const params = new URLSearchParams(rawQuery)
  params.delete("pagination")
  params.set("page", String(page))
  params.set("itemsPerPage", String(itemsPerPage))

  return `${pathname}?${params.toString()}`
}

function extractPageMembers<TDto>(
  response: HydraCollectionPageDto<TDto>
): readonly TDto[] {
  if (Array.isArray(response.member)) {
    return response.member
  }
  if (Array.isArray(response["hydra:member"])) {
    return response["hydra:member"]
  }
  return []
}

function extractTotalItems<TDto>(
  response: HydraCollectionPageDto<TDto>
): number | undefined {
  if (typeof response.totalItems === "number") {
    return response.totalItems
  }
  if (typeof response["hydra:totalItems"] === "number") {
    return response["hydra:totalItems"]
  }
  return undefined
}

function hasNextPage<TDto>(response: HydraCollectionPageDto<TDto>): boolean {
  const view = response.view ?? response["hydra:view"]
  if (!view) {
    return false
  }
  const next = view.next ?? view["hydra:next"]
  return typeof next === "string" && next.trim() !== ""
}

export async function fetchAllHydraPages<TDto>(
  client: HydraPageClient,
  baseEndpoint: string,
  options: FetchAllHydraPagesOptions = {}
): Promise<HydraCollectionPageDto<TDto>> {
  const itemsPerPage = Math.max(
    1,
    Math.min(
      MAX_COLLECTION_PAGE_SIZE,
      options.itemsPerPage ?? MAX_COLLECTION_PAGE_SIZE
    )
  )
  const maxPages = Math.max(1, options.maxPages ?? DEFAULT_MAX_COLLECTION_PAGES)

  const collected: TDto[] = []
  let reportedTotalItems: number | undefined

  for (let page = 1; page <= maxPages; page += 1) {
    const endpoint = buildPageEndpoint(baseEndpoint, page, itemsPerPage)
    const response = await client.get<HydraCollectionPageDto<TDto>>(endpoint)

    const members = extractPageMembers(response)
    collected.push(...members)

    const pageTotal = extractTotalItems(response)
    if (pageTotal !== undefined) {
      reportedTotalItems = pageTotal
    }

    if (hasNextPage(response)) {
      continue
    }

    if (
      reportedTotalItems !== undefined &&
      collected.length < reportedTotalItems &&
      members.length >= itemsPerPage
    ) {
      continue
    }

    break
  }

  const totalItems = reportedTotalItems ?? collected.length

  return {
    member: collected,
    "hydra:member": collected,
    totalItems,
    "hydra:totalItems": totalItems,
  }
}
