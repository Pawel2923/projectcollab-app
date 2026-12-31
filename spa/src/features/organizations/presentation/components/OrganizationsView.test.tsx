import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { organizationKeys } from "../../application/organization-keys"
import { OrganizationsView } from "./OrganizationsView"

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({
    children,
    to,
    params,
    ...props
  }: {
    children?: React.ReactNode
    to: string
    params?: Record<string, string>
    [key: string]: unknown
  }) => {
    const resolvedHref = params
      ? Object.entries(params).reduce(
          (href, [key, value]) => href.replace(`$${key}`, value),
          to
        )
      : to
    return (
      <a href={resolvedHref} {...props}>
        {children}
      </a>
    )
  },
}))

function createSeededQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        staleTime: Infinity,
      },
    },
  })
}

describe("OrganizationsView", () => {
  it("renders title, search input, create form, organization cards, member count, and pagination from seeded cache", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(organizationKeys.list(1, 12), {
      items: [
        { id: 10, name: "Acme Corp" },
        { id: 11, name: "Beta Labs" },
      ],
      totalItems: 14,
      page: 1,
      itemsPerPage: 12,
    })
    queryClient.setQueryData(organizationKeys.members(10), [
      {
        id: 1,
        organizationId: 10,
        member: { id: 1, email: "a@b.com", username: "Alice" },
        role: "CREATOR",
        isBlocked: false,
        joinedAt: "2026-10-01T00:00:00Z",
      },
    ])
    queryClient.setQueryData(organizationKeys.members(11), [
      {
        id: 2,
        organizationId: 11,
        member: { id: 1, email: "a@b.com", username: "Alice" },
        role: "MEMBER",
        isBlocked: false,
        joinedAt: "2026-10-01T00:00:00Z",
      },
      {
        id: 3,
        organizationId: 11,
        member: { id: 2, email: "c@d.com", username: "Bob" },
        role: "ADMIN",
        isBlocked: false,
        joinedAt: "2026-10-01T00:00:00Z",
      },
    ])

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <OrganizationsView page={1} itemsPerPage={12} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.organizations_title())
    const searchInput = html.match(/<input[^>]*type="search"[^>]*>/)?.[0]
    expect(searchInput).toBeDefined()
    expect(searchInput).toContain('autoComplete="off"')
    expect(searchInput).toContain('data-1p-ignore="true"')
    expect(html).toContain(
      `placeholder="${m.organizations_search_placeholder()}"`
    )
    expect(html).toContain("Acme Corp")
    expect(html).toContain('href="/organizations/10/overview"')
    expect(html).toContain(m.organizations_member_count_one())
    expect(html).toContain("Beta Labs")
    expect(html).toContain(m.organizations_member_count_other({ count: "2" }))
    expect(html).toContain(m.organizations_create_title())
    expect(html).toContain(m.organizations_join_card_title())
    expect(html).toContain(
      m.organizations_pagination_page_of({ page: "1", totalPages: "2" })
    )
    expect(html).toContain(m.organizations_pagination_previous())
    expect(html).toContain(m.organizations_pagination_next())
  })

  it("renders empty state when seeded organization list is empty", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(organizationKeys.list(1, 12), {
      items: [],
      totalItems: 0,
      page: 1,
      itemsPerPage: 12,
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <OrganizationsView page={1} itemsPerPage={12} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.organizations_empty_title())
    expect(html).toContain(m.organizations_empty_subtitle())
    expect(html).not.toContain(m.organizations_pagination_previous())
  })

  it("renders loading skeletons when query data is not yet loaded", () => {
    const queryClient = createSeededQueryClient()

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <OrganizationsView page={1} itemsPerPage={12} />
      </QueryClientProvider>
    )

    expect(html).toContain('aria-busy="true"')
  })
})
