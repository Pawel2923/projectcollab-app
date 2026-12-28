import { m } from "@/paraglide/messages"

const APP_NAME = "ProjectCollab"

function withAppName(...parts: readonly string[]): string {
  const nonEmpty = parts.filter((part) => part.trim().length > 0)
  return nonEmpty.length > 0
    ? `${nonEmpty.join(" | ")} | ${APP_NAME}`
    : APP_NAME
}

/**
 * Resolves a localized, route-specific browser document title for any SPA path,
 * including deeply nested organization and project sub-routes.
 */
export function resolveRouteTitle(rawPathname: string): string {
  const pathname =
    rawPathname.length > 1 ? rawPathname.replace(/\/+$/, "") : rawPathname

  if (pathname === "" || pathname === "/") {
    return APP_NAME
  }

  if (pathname === "/signin") return withAppName(m.auth_sign_in_title())
  if (pathname === "/signup") return withAppName(m.auth_sign_up_title())
  if (pathname === "/logout") return withAppName(m.landing_nav_log_out())
  if (pathname === "/reset-password" || pathname.startsWith("/reset-password/"))
    return withAppName(m.auth_reset_password_title())
  if (pathname === "/verify-email" || pathname.startsWith("/verify-email/"))
    return withAppName(m.auth_verify_email_title())

  if (pathname === "/account") return withAppName(m.account_page_title())
  if (pathname === "/search") return withAppName(m.search_page_title())

  if (pathname === "/policy/privacy")
    return withAppName(m.policy_privacy_title())
  if (pathname === "/policy/terms")
    return withAppName(m.policy_hub_terms_title())
  if (pathname === "/policy/cookies")
    return withAppName(m.policy_cookies_title())
  if (pathname === "/policy/accessibility")
    return withAppName(m.policy_accessibility_title())
  if (pathname === "/policy") return withAppName(m.policy_hub_title())

  if (pathname.startsWith("/organizations/join/")) {
    return withAppName(m.organizations_join_card_title())
  }

  // Project-level nested routes: /organizations/:orgId/projects/:projectId/...
  const projectMatch = pathname.match(
    /^\/organizations\/[^/]+\/projects\/[^/]+(?:\/(.*))?$/
  )
  if (projectMatch) {
    const subPath = projectMatch[1] ?? ""

    if (subPath === "" || subPath === "table") {
      return withAppName(m.project_nav_kanban())
    }
    if (subPath === "list") {
      return withAppName(m.project_nav_issues_list())
    }
    if (subPath === "sprints") {
      return withAppName(m.project_nav_sprints())
    }
    if (subPath === "settings") {
      return withAppName(m.project_settings_title())
    }
    if (subPath === "summary") {
      return withAppName(m.project_nav_summary())
    }
    if (subPath === "summary/gantt") {
      return withAppName(m.project_summary_tab_gantt(), m.project_nav_summary())
    }
    if (subPath === "summary/reports") {
      return withAppName(
        m.project_summary_tab_reports(),
        m.project_nav_summary()
      )
    }
    if (subPath.startsWith("issues/")) {
      return withAppName(m.search_group_issues())
    }

    return withAppName(m.org_nav_projects())
  }

  // Organization-level nested routes: /organizations/:orgId/...
  const orgMatch = pathname.match(/^\/organizations\/[^/]+(?:\/(.*))?$/)
  if (orgMatch) {
    const subPath = orgMatch[1] ?? ""

    if (subPath === "" || subPath === "overview") {
      return withAppName(m.org_nav_overview(), m.organizations_title())
    }
    if (subPath === "projects") {
      return withAppName(m.org_nav_projects(), m.organizations_title())
    }
    if (subPath === "chats" || subPath.startsWith("chats/")) {
      return withAppName(m.org_nav_chats(), m.organizations_title())
    }
    if (subPath === "members") {
      return withAppName(m.org_nav_members(), m.organizations_title())
    }
    if (subPath === "settings") {
      return withAppName(m.org_settings_title(), m.organizations_title())
    }
  }

  if (pathname === "/organizations") {
    return withAppName(m.organizations_title())
  }

  return APP_NAME
}
