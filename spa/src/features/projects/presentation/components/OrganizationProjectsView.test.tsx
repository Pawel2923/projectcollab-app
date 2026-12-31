import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { UserContext } from "@/features/authentication"
import { organizationKeys } from "@/features/organizations"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import { projectKeys } from "../../application/project-keys"
import { OrganizationProjectsView } from "./OrganizationProjectsView"

vi.mock("@tanstack/react-router", () => ({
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
      <a data-spa-link="true" href={resolvedHref} {...props}>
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

function createUserContextValue(
  id: number,
  roles: readonly string[] = ["ROLE_USER"]
) {
  return {
    user: {
      id,
      email: `user-${id}@example.com`,
      username: `User ${id}`,
      roles,
      isVerified: true,
      registeredAt: "2026-10-01T10:00:00Z" as UtcIsoString,
    },
    setUser: vi.fn(),
    isLoading: false,
    isLoggingOut: false,
    logout: vi.fn(),
  }
}

describe("OrganizationProjectsView", () => {
  it("renders organization projects grid with SPA links to project summary and pagination when totalItems exceeds page size", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(organizationKeys.detail(5), {
      id: 5,
      name: "Acme Engineering",
    })
    queryClient.setQueryData(organizationKeys.members(5), [
      {
        id: 1,
        organizationId: 5,
        member: { id: 42, email: "admin@example.com", username: "Admin" },
        role: "CREATOR",
        isBlocked: false,
        joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
      },
    ])
    queryClient.setQueryData(projectKeys.list(5, 1, 12), {
      items: [
        {
          id: 11,
          organizationId: 5,
          name: "Web Platform",
          isArchived: false,
          memberCount: 3,
        },
        {
          id: 12,
          organizationId: 5,
          name: "Mobile App",
          isArchived: false,
          memberCount: 1,
        },
      ],
      totalItems: 15,
      page: 1,
      itemsPerPage: 12,
    })

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <UserContext.Provider value={createUserContextValue(42)}>
          <OrganizationProjectsView organizationId={5} page={1} />
        </UserContext.Provider>
      </QueryClientProvider>
    )

    const searchInput = html.match(/<input[^>]*type="search"[^>]*>/)?.[0]
    expect(searchInput).toBeDefined()
    expect(searchInput).toContain('autoComplete="off"')
    expect(searchInput).toContain('data-1p-ignore="true"')
    expect(html).toContain(m.projects_page_title())
    expect(html).toContain("Acme Engineering")
    expect(html).toContain("Web Platform")
    expect(html).toContain("Mobile App")
    expect(html).toContain(
      'data-spa-link="true" href="/organizations/5/projects/11/summary"'
    )
    expect(html).toContain(m.projects_member_count_one())
    expect(html).toContain(m.projects_member_count_other({ count: "3" }))
    expect(html).toContain(
      m.projects_pagination_page_of({ page: "1", totalPages: "2" })
    )
    expect(html).toContain(m.projects_create_title())
  })

  it("renders empty state with create prompt for authorized users and hides prompt for regular members", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(organizationKeys.detail(5), {
      id: 5,
      name: "Acme Engineering",
    })
    queryClient.setQueryData(organizationKeys.members(5), [
      {
        id: 1,
        organizationId: 5,
        member: { id: 42, email: "admin@example.com", username: "Admin" },
        role: "ADMIN",
        isBlocked: false,
        joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
      },
      {
        id: 2,
        organizationId: 5,
        member: { id: 99, email: "member@example.com", username: "Member" },
        role: "MEMBER",
        isBlocked: false,
        joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
      },
    ])
    queryClient.setQueryData(projectKeys.list(5, 1, 12), {
      items: [],
      totalItems: 0,
      page: 1,
      itemsPerPage: 12,
    })

    const adminHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <UserContext.Provider value={createUserContextValue(42)}>
          <OrganizationProjectsView organizationId={5} page={1} />
        </UserContext.Provider>
      </QueryClientProvider>
    )

    expect(adminHtml).toContain(m.projects_empty_title())
    expect(adminHtml).toContain(m.projects_empty_subtitle())
    expect(adminHtml).toContain(m.projects_create_title())

    const memberHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <UserContext.Provider value={createUserContextValue(99)}>
          <OrganizationProjectsView organizationId={5} page={1} />
        </UserContext.Provider>
      </QueryClientProvider>
    )

    expect(memberHtml).toContain(m.projects_empty_title())
    expect(memberHtml).not.toContain(m.projects_empty_subtitle())
    expect(memberHtml).not.toContain(m.projects_create_title())
  })

  it("renders project card action menu for organization managers and hides it for non-managing members", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(organizationKeys.detail(5), {
      id: 5,
      name: "Acme Engineering",
    })
    queryClient.setQueryData(organizationKeys.members(5), [
      {
        id: 1,
        organizationId: 5,
        member: { id: 42, email: "admin@example.com", username: "Admin" },
        role: "ADMIN",
        isBlocked: false,
        joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
      },
      {
        id: 2,
        organizationId: 5,
        member: { id: 99, email: "member@example.com", username: "Member" },
        role: "MEMBER",
        isBlocked: false,
        joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
      },
    ])
    queryClient.setQueryData(projectKeys.list(5, 1, 12), {
      items: [
        {
          id: 11,
          organizationId: 5,
          name: "Web Platform",
          isArchived: false,
          memberCount: 3,
        },
      ],
      totalItems: 1,
      page: 1,
      itemsPerPage: 12,
    })
    queryClient.setQueryData(projectKeys.members(11), [
      {
        id: 50,
        projectId: 11,
        member: { id: 99, email: "member@example.com", username: "Member" },
        role: "DEVELOPER",
        isBlocked: false,
        joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
      },
    ])

    const managerHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <UserContext.Provider
          value={{
            user: {
              id: 42,
              email: "admin@example.com",
              username: "Admin",
              roles: ["ROLE_USER"],
              isVerified: true,
              registeredAt: "2026-10-01T10:00:00Z" as UtcIsoString,
            },
            setUser: vi.fn(),
            isLoading: false,
            isLoggingOut: false,
            logout: vi.fn(),
          }}
        >
          <OrganizationProjectsView organizationId={5} page={1} />
        </UserContext.Provider>
      </QueryClientProvider>
    )

    expect(managerHtml).toContain(
      m.projects_menu_aria_label({ name: "Web Platform" })
    )

    const developerHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <UserContext.Provider
          value={{
            user: {
              id: 99,
              email: "member@example.com",
              username: "Member",
              roles: ["ROLE_USER"],
              isVerified: true,
              registeredAt: "2026-10-02T10:00:00Z" as UtcIsoString,
            },
            setUser: vi.fn(),
            isLoading: false,
            isLoggingOut: false,
            logout: vi.fn(),
          }}
        >
          <OrganizationProjectsView organizationId={5} page={1} />
        </UserContext.Provider>
      </QueryClientProvider>
    )

    expect(developerHtml).not.toContain(
      m.projects_menu_aria_label({ name: "Web Platform" })
    )
  })

  it("shows CreateProjectForm for CREATOR, ADMIN, and ROLE_ADMIN and hides it for blocked ADMIN and unauthenticated users", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(organizationKeys.detail(5), {
      id: 5,
      name: "Acme Engineering",
    })
    queryClient.setQueryData(organizationKeys.members(5), [
      {
        id: 1,
        organizationId: 5,
        member: { id: 10, email: "creator@example.com", username: "Creator" },
        role: "CREATOR",
        isBlocked: false,
        joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
      },
      {
        id: 2,
        organizationId: 5,
        member: { id: 20, email: "blocked@example.com", username: "Blocked" },
        role: "ADMIN",
        isBlocked: true,
        joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
      },
    ])
    queryClient.setQueryData(projectKeys.list(5, 1, 12), {
      items: [],
      totalItems: 0,
      page: 1,
      itemsPerPage: 12,
    })

    const creatorHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <UserContext.Provider value={createUserContextValue(10)}>
          <OrganizationProjectsView organizationId={5} page={1} />
        </UserContext.Provider>
      </QueryClientProvider>
    )
    expect(creatorHtml).toContain(m.projects_create_title())

    const sysAdminHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <UserContext.Provider
          value={createUserContextValue(999, ["ROLE_ADMIN"])}
        >
          <OrganizationProjectsView organizationId={5} page={1} />
        </UserContext.Provider>
      </QueryClientProvider>
    )
    expect(sysAdminHtml).toContain(m.projects_create_title())

    const blockedAdminHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <UserContext.Provider value={createUserContextValue(20)}>
          <OrganizationProjectsView organizationId={5} page={1} />
        </UserContext.Provider>
      </QueryClientProvider>
    )
    expect(blockedAdminHtml).not.toContain(m.projects_create_title())

    const unauthenticatedHtml = renderToString(
      <QueryClientProvider client={queryClient}>
        <OrganizationProjectsView organizationId={5} page={1} />
      </QueryClientProvider>
    )
    expect(unauthenticatedHtml).not.toContain(m.projects_create_title())
  })
})
