import { m } from "@/paraglide/messages"
import type { ProjectRoleValue } from "../domain/models/project"

export function formatProjectRoleLabel(role: ProjectRoleValue | null): string {
  switch (role) {
    case "CREATOR":
      return m.project_settings_role_creator()
    case "ADMIN":
      return m.project_settings_role_admin()
    case "PRODUCT_OWNER":
      return m.project_settings_role_product_owner()
    case "SCRUM_MASTER":
      return m.project_settings_role_scrum_master()
    case "DEVELOPER":
      return m.project_settings_role_developer()
    case "EDITOR":
      return m.project_settings_role_editor()
    case "MEMBER":
      return m.project_settings_role_member()
    case "VIEWER":
      return m.project_settings_role_viewer()
    default:
      return m.project_settings_role_unknown()
  }
}
