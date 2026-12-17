import { beforeEach, describe, expect, it } from "vitest"
import { setAppLocale } from "@/shared/i18n"
import { resolveRouteTitle } from "./resolve-route-title"

describe("resolveRouteTitle", () => {
  beforeEach(async () => {
    await setAppLocale("en")
  })

  it("resolves top-level public, auth, account, and policy routes", () => {
    expect(resolveRouteTitle("/")).toBe("ProjectCollab")
    expect(resolveRouteTitle("/signin")).toBe("Sign in | ProjectCollab")
    expect(resolveRouteTitle("/signup")).toBe("Sign up | ProjectCollab")
    expect(resolveRouteTitle("/reset-password/sent")).toBe(
      "Reset password | ProjectCollab"
    )
    expect(resolveRouteTitle("/verify-email/verify")).toBe(
      "Verify email | ProjectCollab"
    )
    expect(resolveRouteTitle("/account")).toBe(
      "Account Settings | ProjectCollab"
    )
    expect(resolveRouteTitle("/search")).toBe("Search | ProjectCollab")
    expect(resolveRouteTitle("/policy")).toBe(
      "Terms & Policies | ProjectCollab"
    )
    expect(resolveRouteTitle("/policy/privacy")).toBe(
      "Privacy Policy | ProjectCollab"
    )
    expect(resolveRouteTitle("/policy/cookies")).toBe(
      "Cookie & Client Storage Policy | ProjectCollab"
    )
    expect(resolveRouteTitle("/policy/accessibility")).toBe(
      "Accessibility Statement | ProjectCollab"
    )
  })

  it("resolves organization list, join, and nested organization sub-routes", () => {
    expect(resolveRouteTitle("/organizations")).toBe(
      "Organizations | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/join/abc123")).toBe(
      "Join with invitation | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/overview")).toBe(
      "Overview | Organizations | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/projects")).toBe(
      "Projects | Organizations | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/chats")).toBe(
      "Chats | Organizations | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/chats/99")).toBe(
      "Chats | Organizations | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/members")).toBe(
      "Members | Organizations | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/settings")).toBe(
      "Settings | Organizations | ProjectCollab"
    )
  })

  it("resolves deeply nested project sub-routes", () => {
    expect(resolveRouteTitle("/organizations/42/projects/7")).toBe(
      "Kanban board | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/projects/7/table")).toBe(
      "Kanban board | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/projects/7/list")).toBe(
      "Issue list | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/projects/7/sprints")).toBe(
      "Sprints | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/projects/7/settings")).toBe(
      "Project settings | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/projects/7/summary")).toBe(
      "Summary | ProjectCollab"
    )
    expect(
      resolveRouteTitle("/organizations/42/projects/7/summary/gantt")
    ).toBe("Gantt schedule | Summary | ProjectCollab")
    expect(
      resolveRouteTitle("/organizations/42/projects/7/summary/reports")
    ).toBe("Reports | Summary | ProjectCollab")
    expect(resolveRouteTitle("/organizations/42/projects/7/issues/123")).toBe(
      "Issues | ProjectCollab"
    )
  })

  it("localizes document titles in Polish", async () => {
    await setAppLocale("pl")

    expect(resolveRouteTitle("/organizations/42/chats/99")).toBe(
      "Czaty | Organizacje | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/members")).toBe(
      "Członkowie | Organizacje | ProjectCollab"
    )
    expect(resolveRouteTitle("/organizations/42/projects/7/sprints")).toBe(
      "Sprinty | ProjectCollab"
    )
    expect(resolveRouteTitle("/account")).toBe(
      "Ustawienia konta | ProjectCollab"
    )
  })
})
