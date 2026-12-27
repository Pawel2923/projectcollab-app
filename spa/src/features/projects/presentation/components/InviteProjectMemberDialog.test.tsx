import * as React from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import type { OrganizationMember } from "@/features/organizations"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import type { ProjectMember } from "../../domain/models/project"
import { InviteProjectMemberDialog } from "./InviteProjectMemberDialog"

vi.mock("@base-ui/react/dialog", () => ({
  Dialog: {
    Root: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Trigger: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Portal: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Backdrop: (props: React.ComponentProps<"div">) => <div {...props} />,
    Popup: (props: React.ComponentProps<"div">) => <div {...props} />,
    Close: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Title: (props: React.ComponentProps<"h2">) => <h2 {...props} />,
    Description: (props: React.ComponentProps<"p">) => <p {...props} />,
  },
}))

const existingProjectMembers: readonly ProjectMember[] = [
  {
    id: 1,
    projectId: 11,
    member: { id: 10, email: "alice@example.com", username: "Alice Admin" },
    role: "ADMIN",
    isBlocked: false,
    joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
  },
]

const organizationMembers: readonly OrganizationMember[] = [
  {
    id: 100,
    organizationId: 5,
    member: { id: 10, email: "alice@example.com", username: "Alice Admin" },
    role: "ADMIN",
    isBlocked: false,
    joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
  },
  {
    id: 101,
    organizationId: 5,
    member: { id: 20, email: "bob@example.com", username: "Bob Builder" },
    role: "MEMBER",
    isBlocked: false,
    joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
  },
  {
    id: 102,
    organizationId: 5,
    member: { id: 30, email: "blocked@example.com", username: "Blocked User" },
    role: "MEMBER",
    isBlocked: true,
    joinedAt: "2026-10-03T10:00:00Z" as UtcIsoString,
  },
]

function renderDialog(
  props: Partial<React.ComponentProps<typeof InviteProjectMemberDialog>> = {}
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return renderToString(
    <QueryClientProvider client={queryClient}>
      <InviteProjectMemberDialog
        open
        onOpenChange={vi.fn()}
        organizationId={5}
        projectId={11}
        existingMembers={existingProjectMembers}
        organizationMembers={organizationMembers}
        {...props}
      />
    </QueryClientProvider>
  )
}

describe("InviteProjectMemberDialog", () => {
  it("lists only non-blocked organization members who are not already in the project and defaults role to Developer", () => {
    const html = renderDialog()

    expect(html).toContain(m.project_invite_dialog_title())
    expect(html).toContain("Bob Builder")
    expect(html).toContain("bob@example.com")
    expect(html).not.toContain("Alice Admin")
    expect(html).not.toContain("Blocked User")
    expect(html).toContain(m.project_settings_role_developer())
  })

  it("renders empty message when all organization members are already in the project", () => {
    const html = renderDialog({
      organizationMembers: [organizationMembers[0]],
    })

    expect(html).toContain(m.project_invite_all_members_added())
  })

  it("renders error alert and retry button when loading candidates fails", () => {
    const html = renderDialog({
      candidatesError: true,
      onRetryCandidates: vi.fn(),
    })

    expect(html).toContain(m.project_invite_candidates_load_error())
    expect(html).toContain(m.projects_retry_button())
  })

  it("renders permission tips for the selected invite role", () => {
    const html = renderDialog()

    expect(html).toContain(
      m.role_tips_permissions_heading({
        role: m.project_settings_role_developer(),
      })
    )
    expect(html).toContain(m.project_settings_role_tip_developer_issues())
    expect(html).toContain(m.project_settings_role_tip_developer_inherited())
  })
})
