import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { organizationKeys } from "../../application/organization-keys"
import { OrganizationMembersView } from "./OrganizationMembersView"

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
}))

vi.mock("@/features/authentication", () => ({
  useUserContext: () => ({
    user: {
      id: 42,
      email: "owner@example.com",
      username: "Owner",
      roles: ["ROLE_USER"],
    },
  }),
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

describe("OrganizationMembersView", () => {
  it("renders members table with CREATOR badge, role dropdowns, invite button, and self indicator", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(organizationKeys.members(5), [
      {
        id: 101,
        organizationId: 5,
        member: { id: 42, email: "owner@example.com", username: "Owner" },
        role: "CREATOR",
        isBlocked: false,
        joinedAt: "2026-10-01T10:00:00Z",
      },
      {
        id: 102,
        organizationId: 5,
        member: { id: 99, email: "alice@example.com", username: "Alice" },
        role: "MEMBER",
        isBlocked: false,
        joinedAt: "2026-10-02T10:00:00Z",
      },
    ])

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <OrganizationMembersView organizationId={5} />
      </QueryClientProvider>
    )

    expect(html).toContain(m.org_members_title())
    expect(html).toContain(m.org_members_invite_button())
    expect(html).toContain("owner@example.com")
    expect(html).toContain(m.org_members_you_suffix())
    expect(html).toContain(m.org_members_role_creator())
    expect(html).toContain("Alice")
    expect(html).toContain("alice@example.com")
    expect(html).toContain('dateTime="2026-10-01T10:00:00Z"')
    expect(html).toContain('dateTime="2026-10-02T10:00:00Z"')
    expect(html).toContain(m.org_members_remove_aria_label({ member: "Alice" }))
    expect(html).not.toContain(
      m.org_members_remove_aria_label({ member: "Owner" })
    )
  })

  it("renders nothing when current user is a non-admin MEMBER (pending redirect)", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(organizationKeys.members(5), [
      {
        id: 101,
        organizationId: 5,
        member: { id: 42, email: "owner@example.com", username: "Owner" },
        role: "MEMBER",
        isBlocked: false,
        joinedAt: "2026-10-01T10:00:00Z",
      },
    ])

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <OrganizationMembersView organizationId={5} />
      </QueryClientProvider>
    )

    expect(html).toBe("")
  })
})
