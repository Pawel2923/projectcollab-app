import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { organizationKeys } from "../../application/organization-keys"
import { ActiveInvitationsList } from "./ActiveInvitationsList"
import { JoinOrganizationByCodeForm } from "./JoinOrganizationByCodeForm"
import { JoinOrganizationInvitationView } from "./JoinOrganizationInvitationView"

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

describe("Organization Invitation Presentation Components", () => {
  it("renders JoinOrganizationByCodeForm with code input and continue CTA", () => {
    const html = renderToString(<JoinOrganizationByCodeForm />)

    expect(html).toContain(m.organizations_join_card_title())
    expect(html).toContain(m.organizations_join_code_label())
    expect(html).toContain(m.organizations_join_card_submit())
  })

  it("renders ActiveInvitationsList with formatted codes, usage counter, copy actions, and zero user emails", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(organizationKeys.invitations(5), [
      {
        id: 14,
        organizationId: 5,
        code: "K7M4P9Q2R8W3",
        createdAt: "2026-11-28T12:00:00Z",
        expiresAt: "2026-12-05T12:00:00Z",
        maxUses: 10,
        usesCount: 3,
        isRevoked: false,
      },
    ])

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <ActiveInvitationsList organizationId={5} enabled />
      </QueryClientProvider>
    )

    expect(html).toContain("K7M4-P9Q2-R8W3")
    expect(html).toContain('dateTime="2026-12-05T12:00:00Z"')
    expect(html).toContain(
      m.organizations_invite_uses_limited({ used: "3", max: "10" })
    )
    expect(html).toContain(m.organizations_invite_copy_link())
    expect(html).toContain(m.organizations_invite_copy_code())
    expect(html).not.toContain("@")
  })

  it("renders JoinOrganizationInvitationView valid preview with organization name and Join button", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(
      organizationKeys.invitationPreview("K7M4P9Q2R8W3"),
      {
        code: "K7M4P9Q2R8W3",
        organizationId: 12,
        organizationName: "Acme Engineering",
        status: "valid",
        alreadyMember: false,
        isBlocked: false,
        expiresAt: "2026-12-05T12:00:00Z",
      }
    )

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <JoinOrganizationInvitationView code="k7m4-p9q2-r8w3" />
      </QueryClientProvider>
    )

    expect(html).toContain("Acme Engineering")
    expect(html).toContain("AE")
    expect(html).toContain('dateTime="2026-12-05T12:00:00Z"')
    expect(html).toContain(
      m.organizations_join_preview_code_badge({ code: "K7M4-P9Q2-R8W3" })
    )
    expect(html).toContain(m.organizations_join_preview_confirm_button())
  })

  it("renders JoinOrganizationInvitationView already-member state with link to overview", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(
      organizationKeys.invitationPreview("K7M4P9Q2R8W3"),
      {
        code: "K7M4P9Q2R8W3",
        organizationId: 12,
        organizationName: "Acme Engineering",
        status: "valid",
        alreadyMember: true,
        isBlocked: false,
        expiresAt: null,
      }
    )

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <JoinOrganizationInvitationView code="K7M4P9Q2R8W3" />
      </QueryClientProvider>
    )

    expect(html).toContain(
      m.organizations_join_preview_already_member_description()
    )
    expect(html).toContain(m.organizations_join_preview_open_org_button())
    expect(html).toContain('href="/organizations/12/overview"')
  })

  it("renders JoinOrganizationInvitationView expired state without Join button", () => {
    const queryClient = createSeededQueryClient()
    queryClient.setQueryData(
      organizationKeys.invitationPreview("K7M4P9Q2R8W3"),
      {
        code: "K7M4P9Q2R8W3",
        organizationId: 12,
        organizationName: "Acme Engineering",
        status: "expired",
        alreadyMember: false,
        isBlocked: false,
        expiresAt: "2026-11-01T00:00:00Z",
      }
    )

    const html = renderToString(
      <QueryClientProvider client={queryClient}>
        <JoinOrganizationInvitationView code="K7M4P9Q2R8W3" />
      </QueryClientProvider>
    )

    expect(html).toContain(m.organizations_join_preview_expired_title())
    expect(html).not.toContain(m.organizations_join_preview_confirm_button())
  })
})
