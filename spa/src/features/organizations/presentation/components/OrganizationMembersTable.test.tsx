import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import type { UtcIsoString } from "@/shared/datetime"
import type { OrganizationMember } from "../../domain/models/organization"
import { OrganizationMembersTable } from "./OrganizationMembersTable"

const MEMBERS: readonly OrganizationMember[] = [
  {
    id: 101,
    organizationId: 5,
    member: { id: 10, email: "creator@example.com", username: "Creator" },
    role: "CREATOR",
    isBlocked: false,
    joinedAt: "2026-10-01T10:00:00Z" as UtcIsoString,
  },
  {
    id: 102,
    organizationId: 5,
    member: { id: 42, email: "admin@example.com", username: "Admin Self" },
    role: "ADMIN",
    isBlocked: false,
    joinedAt: "2026-10-02T10:00:00Z" as UtcIsoString,
  },
  {
    id: 103,
    organizationId: 5,
    member: { id: 99, email: "alice@example.com", username: "Alice" },
    role: "MEMBER",
    isBlocked: false,
    joinedAt: "2026-10-03T10:00:00Z" as UtcIsoString,
  },
]

describe("OrganizationMembersTable", () => {
  it("renders an ADMIN's own row as read-only while keeping other non-CREATOR rows editable", () => {
    const html = renderToString(
      <OrganizationMembersTable
        members={MEMBERS}
        currentUserId={42}
        onRoleChange={vi.fn(async () => {})}
        onBulkRoleChange={vi.fn(async () => {})}
        onRequestRemoveMember={vi.fn()}
      />
    )

    // Header select-all and actions column remain visible for managers
    expect(html).toContain(m.org_members_table_select_all_aria_label())
    expect(html).toContain(m.org_members_table_col_actions())

    // Own ADMIN row keeps "(You)" and read-only badge, with no checkbox, select, or remove button
    expect(html).toContain("Admin Self")
    expect(html).toContain(m.org_members_you_suffix())
    expect(html).not.toContain(
      m.org_members_table_select_member_aria_label({ member: "Admin Self" })
    )
    expect(html).not.toContain(
      m.org_members_role_select_aria_label({ member: "Admin Self" })
    )
    expect(html).not.toContain(
      m.org_members_remove_aria_label({ member: "Admin Self" })
    )

    // CREATOR row remains non-editable
    expect(html).not.toContain(
      m.org_members_table_select_member_aria_label({ member: "Creator" })
    )
    expect(html).not.toContain(
      m.org_members_role_select_aria_label({ member: "Creator" })
    )
    expect(html).not.toContain(
      m.org_members_remove_aria_label({ member: "Creator" })
    )

    // Other non-CREATOR member remains selectable, editable, and removable
    expect(html).toContain(
      m.org_members_table_select_member_aria_label({ member: "Alice" })
    )
    expect(html).toContain(
      m.org_members_role_select_aria_label({ member: "Alice" })
    )
    expect(html).toContain(m.org_members_remove_aria_label({ member: "Alice" }))
  })

  it("hides checkboxes, role dropdowns, and remove actions in read-only mode", () => {
    const html = renderToString(
      <OrganizationMembersTable members={MEMBERS} currentUserId={99} readOnly />
    )

    expect(html).toContain("Creator")
    expect(html).toContain("Admin Self")
    expect(html).toContain("Alice")
    expect(html).toContain(m.org_members_you_suffix())
    expect(html).toContain(m.org_members_role_creator())
    expect(html).toContain(m.org_members_role_admin())
    expect(html).toContain(m.org_members_role_member())

    expect(html).not.toContain(m.org_members_table_select_all_aria_label())
    expect(html).not.toContain(m.org_members_table_col_actions())
    expect(html).not.toContain(
      m.org_members_table_select_member_aria_label({ member: "Alice" })
    )
    expect(html).not.toContain(
      m.org_members_table_select_member_aria_label({ member: "Admin Self" })
    )
    expect(html).not.toContain(
      m.org_members_role_select_aria_label({ member: "Alice" })
    )
    expect(html).not.toContain(
      m.org_members_role_select_aria_label({ member: "Admin Self" })
    )
    expect(html).not.toContain(
      m.org_members_remove_aria_label({ member: "Alice" })
    )
    expect(html).not.toContain(
      m.org_members_remove_aria_label({ member: "Admin Self" })
    )
  })

  it("renders high-contrast AppAvatar badges for members so avatars do not blend into the table background", () => {
    const html = renderToString(
      <OrganizationMembersTable members={MEMBERS} currentUserId={99} readOnly />
    )

    expect(html).toContain("bg-primary")
    expect(html).toContain("text-primary-foreground")
  })

  it("renders role overview tip in the header and per-row role permission tips in both manager and read-only modes", () => {
    const managerHtml = renderToString(
      <OrganizationMembersTable
        members={MEMBERS}
        currentUserId={42}
        onRoleChange={vi.fn(async () => {})}
        onBulkRoleChange={vi.fn(async () => {})}
        onRequestRemoveMember={vi.fn()}
      />
    )

    expect(managerHtml).toContain(m.org_members_role_tips_overview_aria_label())
    expect(managerHtml).toContain(
      m.role_tips_info_aria_label({ role: m.org_members_role_creator() })
    )
    expect(managerHtml).toContain(
      m.role_tips_info_aria_label({ role: m.org_members_role_admin() })
    )
    expect(managerHtml).toContain(
      m.role_tips_info_aria_label({ role: m.org_members_role_member() })
    )

    const readOnlyHtml = renderToString(
      <OrganizationMembersTable members={MEMBERS} currentUserId={99} readOnly />
    )

    expect(readOnlyHtml).toContain(
      m.org_members_role_tips_overview_aria_label()
    )
    expect(readOnlyHtml).toContain(
      m.role_tips_info_aria_label({ role: m.org_members_role_creator() })
    )
    expect(readOnlyHtml).toContain(
      m.role_tips_info_aria_label({ role: m.org_members_role_admin() })
    )
    expect(readOnlyHtml).toContain(
      m.role_tips_info_aria_label({ role: m.org_members_role_member() })
    )
  })
})
