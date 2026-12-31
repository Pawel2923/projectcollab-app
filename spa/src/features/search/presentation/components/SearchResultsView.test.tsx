import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { I18nProvider, setAppLocale } from "@/shared/i18n"
import { searchKeys } from "../../application/search-keys"
import { createEmptySearchResults } from "../../domain/models/search-results"
import { SearchResultsView } from "./SearchResultsView"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
    ...props
  }: {
    children: React.ReactNode
    to: string
    params?: Record<string, string>
    [key: string]: unknown
  }) => {
    let href = to
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        href = href.replace(`$${k}`, v)
      }
    }
    return (
      <a href={href} {...props}>
        {children}
      </a>
    )
  },
  useCanGoBack: () => false,
  useRouter: () => ({
    history: { back: vi.fn() },
    navigate: vi.fn(),
  }),
}))

function renderWithQueryClient(
  ui: React.ReactElement,
  queryClient = new QueryClient()
) {
  return renderToString(
    <QueryClientProvider client={queryClient}>
      <I18nProvider>{ui}</I18nProvider>
    </QueryClientProvider>
  )
}

describe("SearchResultsView", () => {
  beforeEach(async () => {
    await setAppLocale("en")
  })

  it("renders initial prompt when query is empty", () => {
    const html = renderWithQueryClient(
      <SearchResultsView query="" onQuerySubmit={vi.fn()} />
    )

    const searchInput = html.match(/<input[^>]*type="search"[^>]*>/)?.[0]
    expect(searchInput).toBeDefined()
    expect(searchInput).toContain('autoComplete="off"')
    expect(searchInput).toContain('data-1p-ignore="true"')
    expect(html).toContain(m.search_page_title())
    expect(html).toContain(m.search_page_description())
  })

  it("renders grouped results and links for all entity categories", () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(searchKeys.global("alpha"), {
      issues: [
        {
          id: 11,
          title: "Alpha bug",
          key: "ALP-11",
          type: "BUG",
          projectName: "Alpha Project",
          projectId: 3,
          organizationId: 1,
        },
      ],
      projects: [
        {
          id: 3,
          name: "Alpha Project",
          organizationName: "Alpha Org",
          organizationId: 1,
        },
      ],
      organizations: [{ id: 1, name: "Alpha Org" }],
      chats: [
        {
          id: 7,
          name: "Alpha Chat",
          organizationId: 1,
          organizationName: "Alpha Org",
        },
      ],
      users: [{ id: 42, email: "alpha@example.com", username: "alphauser" }],
    })

    const html = renderWithQueryClient(
      <SearchResultsView query="alpha" onQuerySubmit={vi.fn()} />,
      queryClient
    )

    expect(html).toContain("Alpha bug")
    expect(html).toContain("/organizations/1/projects/3/issues/11")
    expect(html).toContain("Alpha Project")
    expect(html).toContain("/organizations/1/projects/3")
    expect(html).toContain("Alpha Org")
    expect(html).toContain("/organizations/1/overview")
    expect(html).toContain("Alpha Chat")
    expect(html).toContain("/organizations/1/chats/7")
    expect(html).toContain("alphauser")
    expect(html).toContain("alpha@example.com")
  })

  it("renders empty state when search returns no matches", () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(
      searchKeys.global("nothing"),
      createEmptySearchResults()
    )

    const html = renderWithQueryClient(
      <SearchResultsView query="nothing" onQuerySubmit={vi.fn()} />,
      queryClient
    )

    expect(html).toContain(m.search_page_empty())
    expect(html).not.toContain("bg-muted/10")
  })
})
