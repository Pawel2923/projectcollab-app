import { m } from "@/paraglide/messages"
import type { RoleTipEntry } from "@/shared/ui"
import type { OrganizationRoleValue } from "../domain/models/organization"

const ORGANIZATION_OVERVIEW_ROLE_ORDER: readonly OrganizationRoleValue[] = [
  "CREATOR",
  "ADMIN",
  "MEMBER",
]

export function getOrganizationRoleTip(
  role: OrganizationRoleValue | null
): RoleTipEntry {
  switch (role) {
    case "CREATOR":
      return {
        label: m.org_members_role_creator(),
        permissions: [m.org_members_role_tip_creator_ownership()],
        inherited: m.org_members_role_tip_creator_inherited(),
      }
    case "ADMIN":
      return {
        label: m.org_members_role_admin(),
        permissions: [
          m.org_members_role_tip_admin_settings(),
          m.org_members_role_tip_admin_members(),
          m.org_members_role_tip_admin_projects(),
        ],
        inherited: m.org_members_role_tip_admin_inherited(),
      }
    case "MEMBER":
    default:
      return {
        label: m.org_members_role_member(),
        permissions: [
          m.org_members_role_tip_member_view(),
          m.org_members_role_tip_member_projects(),
          m.org_members_role_tip_member_chats(),
        ],
      }
  }
}

export function getOrganizationRoleTipsOverview(): readonly RoleTipEntry[] {
  return ORGANIZATION_OVERVIEW_ROLE_ORDER.map((role) =>
    getOrganizationRoleTip(role)
  )
}
