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
  it("does not offer removal for the creator or the current user", () => {
    const html = renderToString(
      <ProjectMembersTable
        members={members}
        currentUserId={2}
        canRemoveMembers
        onRoleChange={vi.fn()}
        onRequestRemoveMember={vi.fn()}
      />
    )

    expect(html).toContain(
      `aria-label="${m.project_settings_remove_member()} Member"`
    )
    expect(html).not.toContain(
      `aria-label="${m.project_settings_remove_member()} Creator"`
    )
    expect(html).not.toContain(
      `aria-label="${m.project_settings_remove_member()} Current"`
    )
  })
})
