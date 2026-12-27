import { m } from "@/paraglide/messages"
import type { RoleTipEntry } from "@/shared/ui"
import type { ProjectRoleValue } from "../domain/models/project"
import { formatProjectRoleLabel } from "./project-role-labels"

const PROJECT_OVERVIEW_ROLE_ORDER: readonly ProjectRoleValue[] = [
  "CREATOR",
  "PRODUCT_OWNER",
  "ADMIN",
  "SCRUM_MASTER",
  "DEVELOPER",
  "VIEWER",
]

export function getProjectRoleTip(
  role: ProjectRoleValue | null
): RoleTipEntry | null {
  if (!role) {
    return null
  }

  const label = formatProjectRoleLabel(role)

  switch (role) {
    case "CREATOR":
      return {
        label,
        permissions: [m.project_settings_role_tip_creator_ownership()],
        inherited: m.project_settings_role_tip_creator_inherited(),
      }
    case "PRODUCT_OWNER":
      return {
        label,
        permissions: [
          m.project_settings_role_tip_product_owner_manage(),
          m.project_settings_role_tip_product_owner_members(),
        ],
        inherited: m.project_settings_role_tip_product_owner_inherited(),
      }
    case "ADMIN":
      return {
        label,
        permissions: [
          m.project_settings_role_tip_admin_manage(),
          m.project_settings_role_tip_admin_members(),
          m.project_settings_role_tip_admin_comments(),
        ],
        inherited: m.project_settings_role_tip_admin_inherited(),
      }
    case "SCRUM_MASTER":
      return {
        label,
        permissions: [
          m.project_settings_role_tip_scrum_master_sprints(),
          m.project_settings_role_tip_scrum_master_backlog(),
        ],
        inherited: m.project_settings_role_tip_scrum_master_inherited(),
      }
    case "DEVELOPER":
      return {
        label,
        permissions: [
          m.project_settings_role_tip_developer_issues(),
          m.project_settings_role_tip_developer_comments(),
          m.project_settings_role_tip_developer_reports(),
        ],
        inherited: m.project_settings_role_tip_developer_inherited(),
      }
    case "EDITOR":
      return {
        label,
        permissions: [
          m.project_settings_role_tip_editor_issues(),
          m.project_settings_role_tip_editor_reports(),
        ],
        inherited: m.project_settings_role_tip_editor_inherited(),
      }
    case "MEMBER":
      return {
        label,
        permissions: [m.project_settings_role_tip_member_comments()],
        inherited: m.project_settings_role_tip_member_inherited(),
      }
    case "VIEWER":
      return {
        label,
        permissions: [
          m.project_settings_role_tip_viewer_read_only(),
          m.project_settings_role_tip_viewer_comments(),
        ],
      }
  }
}

export function getProjectRoleTipsOverview(): readonly RoleTipEntry[] {
  return PROJECT_OVERVIEW_ROLE_ORDER.map((role) =>
    getProjectRoleTip(role)
  ).filter((tip): tip is RoleTipEntry => tip !== null)
}
