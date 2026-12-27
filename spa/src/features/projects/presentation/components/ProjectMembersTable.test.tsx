import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import type { ProjectMember } from "../../domain/models/project"
import { ProjectMembersTable } from "./ProjectMembersTable"

const members: readonly ProjectMember[] = [
  {
    id: 1,
    projectId: 11,
    member: { id: 1, email: "creator@example.com", username: "Creator" },
    role: "CREATOR",
    isBlocked: false,
    joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
  },
  {
    id: 2,
    projectId: 11,
    member: { id: 2, email: "current@example.com", username: "Current" },
    role: "ADMIN",
    isBlocked: false,
    joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
  },
  {
    id: 3,
    projectId: 11,
    member: { id: 3, email: "member@example.com", username: "Member" },
    role: "DEVELOPER",
    isBlocked: false,
    joinedAt: "2026-10-03T10:00:00Z" as UtcIsoString,
  },
]

describe("ProjectMembersTable", () => {
  it("renders the current user's row and creator row as read-only while keeping other members editable and removable", () => {
    const html = renderToString(
      <ProjectMembersTable
        members={members}
        currentUserId={2}
        canEditRoles
        canRemoveMembers
        onRoleChange={vi.fn()}
        onRequestRemoveMember={vi.fn()}
      />
    )

    // Current user row keeps "(you)"/"(Ty)" suffix and role label, but has no role selector or remove button
    expect(html).toContain("Current")
    expect(html).toContain(m.project_settings_members_current_user())
    expect(html).toContain(m.project_settings_role_admin())
    expect(html).not.toContain(
      `aria-label="${m.project_settings_members_col_role()}: Current"`
    )
    expect(html).not.toContain(
      `aria-label="${m.project_settings_remove_member()} Current"`
    )

    // Creator row is read-only (no role selector or remove button)
    expect(html).toContain(m.project_settings_role_creator())
    expect(html).not.toContain(
      `aria-label="${m.project_settings_members_col_role()}: Creator"`
    )
    expect(html).not.toContain(
      `aria-label="${m.project_settings_remove_member()} Creator"`
    )

    // Other non-creator member remains editable and removable
    expect(html).toContain(
      `aria-label="${m.project_settings_members_col_role()}: Member"`
    )
    expect(html).toContain(
      `aria-label="${m.project_settings_remove_member()} Member"`
    )
  })

  it("renders the current user's row as read-only regardless of their project role", () => {
    for (const role of [
      "CREATOR",
      "ADMIN",
      "PRODUCT_OWNER",
      "SCRUM_MASTER",
      "DEVELOPER",
      "VIEWER",
    ] as const) {
      const html = renderToString(
        <ProjectMembersTable
          members={[
            {
              id: 20,
              projectId: 11,
              member: { id: 42, email: "self@example.com", username: "Self" },
              role,
              isBlocked: false,
              joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
            },
          ]}
          currentUserId={42}
          canEditRoles
          canRemoveMembers
          onRoleChange={vi.fn()}
          onRequestRemoveMember={vi.fn()}
        />
      )

      expect(html).toContain("Self")
      expect(html).toContain(m.project_settings_members_current_user())
      expect(html).not.toContain(
        `aria-label="${m.project_settings_members_col_role()}: Self"`
      )
      expect(html).not.toContain(
        `aria-label="${m.project_settings_remove_member()} Self"`
      )
    }
  })

  it("renders all roles as read-only when the viewer cannot edit roles while keeping remove actions", () => {
    const html = renderToString(
      <ProjectMembersTable
        members={members}
        currentUserId={2}
        canEditRoles={false}
        canRemoveMembers
        onRoleChange={vi.fn()}
        onRequestRemoveMember={vi.fn()}
      />
    )

    expect(html).not.toContain(
      `aria-label="${m.project_settings_members_col_role()}: Member"`
    )
    expect(html).toContain(m.project_settings_role_developer())
    expect(html).toContain(
      `aria-label="${m.project_settings_remove_member()} Member"`
    )
  })

  it("renders high-contrast AppAvatar badges for members so avatars do not blend into the table background", () => {
    const html = renderToString(
      <ProjectMembersTable
        members={members}
        currentUserId={2}
        canEditRoles={false}
        canRemoveMembers={false}
        onRoleChange={vi.fn()}
        onRequestRemoveMember={vi.fn()}
      />
    )

    expect(html).toContain("bg-primary")
    expect(html).toContain("text-primary-foreground")
  })

  it("renders role overview tip in the header and per-row role permission tips for editable and read-only rows", () => {
    const html = renderToString(
      <ProjectMembersTable
        members={members}
        currentUserId={2}
        canEditRoles
        canRemoveMembers
        onRoleChange={vi.fn()}
        onRequestRemoveMember={vi.fn()}
      />
    )

    expect(html).toContain(m.project_settings_role_tips_overview_aria_label())
    expect(html).toContain(
      m.role_tips_info_aria_label({ role: m.project_settings_role_creator() })
    )
    expect(html).toContain(
      m.role_tips_info_aria_label({ role: m.project_settings_role_admin() })
    )
    expect(html).toContain(
      m.role_tips_info_aria_label({
        role: m.project_settings_role_developer(),
      })
    )
  })
})
