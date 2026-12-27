import { afterEach, describe, expect, it } from "vitest"
import { setAppLocale } from "@/shared/i18n"
import type { OrganizationRoleValue } from "../domain/models/organization"
import {
  getOrganizationRoleTip,
  getOrganizationRoleTipsOverview,
} from "./organization-role-tips"

const ALL_ORG_ROLES: readonly OrganizationRoleValue[] = [
  "CREATOR",
  "ADMIN",
  "MEMBER",
]

describe("organization-role-tips", () => {
  afterEach(async () => {
    await setAppLocale("pl")
  })

  it("returns translated non-empty permissions and expected inheritance for every organization role in English", async () => {
    await setAppLocale("en")

    const creator = getOrganizationRoleTip("CREATOR")
    expect(creator.label).toBe("Creator")
    expect(creator.permissions.length).toBeGreaterThan(0)
    expect(creator.inherited).toContain("Admin")

    const admin = getOrganizationRoleTip("ADMIN")
    expect(admin.label).toBe("Admin")
    expect(admin.permissions.length).toBeGreaterThanOrEqual(3)
    expect(admin.inherited).toContain("Member")

    const member = getOrganizationRoleTip("MEMBER")
    expect(member.label).toBe("Member")
    expect(member.permissions.length).toBeGreaterThanOrEqual(3)
    expect(member.inherited).toBeUndefined()
  })

  it("returns Polish translations for all organization roles when locale is pl", async () => {
    await setAppLocale("pl")

    for (const role of ALL_ORG_ROLES) {
      const tip = getOrganizationRoleTip(role)
      expect(tip.label.length).toBeGreaterThan(0)
      expect(tip.permissions.length).toBeGreaterThan(0)
    }

    expect(getOrganizationRoleTip("CREATOR").label).toBe("Twórca")
    expect(getOrganizationRoleTip("ADMIN").label).toBe("Administrator")
    expect(getOrganizationRoleTip("MEMBER").label).toBe("Członek")
  })

  it("falls back to Member tip when role is null", async () => {
    await setAppLocale("en")
    expect(getOrganizationRoleTip(null)).toEqual(
      getOrganizationRoleTip("MEMBER")
    )
  })

  it("returns all three organization roles in hierarchy order for the overview", async () => {
    await setAppLocale("en")
    const overview = getOrganizationRoleTipsOverview()

    expect(overview.map((entry) => entry.label)).toEqual([
      "Creator",
      "Admin",
      "Member",
    ])
  })
})
