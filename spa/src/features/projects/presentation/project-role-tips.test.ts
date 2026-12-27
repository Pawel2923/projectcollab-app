import { afterEach, describe, expect, it } from "vitest"
import { setAppLocale } from "@/shared/i18n"
import type { ProjectRoleValue } from "../domain/models/project"
import {
  getProjectRoleTip,
  getProjectRoleTipsOverview,
} from "./project-role-tips"

const ALL_PROJECT_ROLES: readonly ProjectRoleValue[] = [
  "CREATOR",
  "PRODUCT_OWNER",
  "ADMIN",
  "SCRUM_MASTER",
  "DEVELOPER",
  "EDITOR",
  "MEMBER",
  "VIEWER",
]

describe("project-role-tips", () => {
  afterEach(async () => {
    await setAppLocale("pl")
  })

  it("returns translated non-empty permissions and expected inheritance for every project role in English", async () => {
    await setAppLocale("en")

    for (const role of ALL_PROJECT_ROLES) {
      const tip = getProjectRoleTip(role)
      expect(tip).not.toBeNull()
      expect(tip?.label.length).toBeGreaterThan(0)
      expect(tip?.permissions.length).toBeGreaterThan(0)
    }

    expect(getProjectRoleTip("CREATOR")?.inherited).toContain("Product owner")
    expect(getProjectRoleTip("PRODUCT_OWNER")?.inherited).toContain("Admin")
    expect(getProjectRoleTip("ADMIN")?.inherited).toContain("Scrum master")
    expect(getProjectRoleTip("SCRUM_MASTER")?.inherited).toContain("Developer")
    expect(getProjectRoleTip("DEVELOPER")?.inherited).toContain("Viewer")
    expect(getProjectRoleTip("EDITOR")?.inherited).toContain("Member")
    expect(getProjectRoleTip("MEMBER")?.inherited).toContain("Viewer")
    expect(getProjectRoleTip("VIEWER")?.inherited).toBeUndefined()
  })

  it("returns Polish translations for all project roles when locale is pl", async () => {
    await setAppLocale("pl")

    for (const role of ALL_PROJECT_ROLES) {
      const tip = getProjectRoleTip(role)
      expect(tip).not.toBeNull()
      expect(tip?.label.length).toBeGreaterThan(0)
      expect(tip?.permissions.length).toBeGreaterThan(0)
    }

    expect(getProjectRoleTip("CREATOR")?.label).toBe("Twórca")
    expect(getProjectRoleTip("PRODUCT_OWNER")?.label).toBe(
      "Właściciel produktu"
    )
    expect(getProjectRoleTip("ADMIN")?.label).toBe("Administrator")
    expect(getProjectRoleTip("SCRUM_MASTER")?.label).toBe("Scrum master")
    expect(getProjectRoleTip("DEVELOPER")?.label).toBe("Programista")
    expect(getProjectRoleTip("VIEWER")?.label).toBe("Obserwator")
  })

  it("returns null when project role is null", () => {
    expect(getProjectRoleTip(null)).toBeNull()
  })

  it("returns Creator and assignable project roles in hierarchy order for the overview", async () => {
    await setAppLocale("en")
    const overview = getProjectRoleTipsOverview()

    expect(overview.map((entry) => entry.label)).toEqual([
      "Creator",
      "Product owner",
      "Admin",
      "Scrum master",
      "Developer",
      "Viewer",
    ])
  })
})
