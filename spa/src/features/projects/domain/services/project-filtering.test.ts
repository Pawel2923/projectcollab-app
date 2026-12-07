import { describe, expect, it } from "vitest"
import type { Project } from "../models/project"
import {
  calculateProjectsTotalPages,
  filterProjectsByName,
  generateProjectAcronym,
  getLegacyProjectBoardUrl,
  getLegacyProjectIssueListUrl,
  getLegacyProjectIssueUrl,
  getLegacyProjectSettingsUrl,
  getLegacyProjectSprintsUrl,
  normalizeProjectsPage,
  parseProjectId,
} from "./project-filtering"

const SAMPLE_PROJECTS: readonly Project[] = [
  {
    id: 1,
    organizationId: 5,
    name: "Web Platform",
    isArchived: false,
    memberCount: 3,
  },
  {
    id: 2,
    organizationId: 5,
    name: "Mobile App",
    isArchived: false,
    memberCount: 2,
  },
  {
    id: 3,
    organizationId: 5,
    name: "Data Pipeline",
    isArchived: false,
    memberCount: 1,
  },
]

describe("project-filtering", () => {
  it("filters projects by case-insensitive trimmed query", () => {
    expect(filterProjectsByName(SAMPLE_PROJECTS, "")).toEqual(SAMPLE_PROJECTS)
    expect(filterProjectsByName(SAMPLE_PROJECTS, "   ")).toEqual(
      SAMPLE_PROJECTS
    )
    expect(filterProjectsByName(SAMPLE_PROJECTS, "  mob ")).toEqual([
      SAMPLE_PROJECTS[1],
    ])
    expect(filterProjectsByName(SAMPLE_PROJECTS, "unknown")).toEqual([])
  })

  it("calculates total pages safely", () => {
    expect(calculateProjectsTotalPages(0, 12)).toBe(1)
    expect(calculateProjectsTotalPages(12, 12)).toBe(1)
    expect(calculateProjectsTotalPages(13, 12)).toBe(2)
    expect(calculateProjectsTotalPages(25, 0)).toBe(1)
  })

  it("normalizes page numbers from numbers, strings, and invalid values", () => {
    expect(normalizeProjectsPage(3)).toBe(3)
    expect(normalizeProjectsPage("4")).toBe(4)
    expect(normalizeProjectsPage(" 2 ")).toBe(2)
    expect(normalizeProjectsPage(0)).toBe(1)
    expect(normalizeProjectsPage(-5)).toBe(1)
    expect(normalizeProjectsPage("abc")).toBe(1)
    expect(normalizeProjectsPage(undefined)).toBe(1)
  })

  it("parses valid positive integer project IDs and rejects invalid inputs", () => {
    expect(parseProjectId(11)).toBe(11)
    expect(parseProjectId("42")).toBe(42)
    expect(parseProjectId("0")).toBeNull()
    expect(parseProjectId("-1")).toBeNull()
    expect(parseProjectId("12abc")).toBeNull()
    expect(parseProjectId(1.5)).toBeNull()
    expect(parseProjectId(null)).toBeNull()
  })

  it("generates two-character uppercase project acronyms", () => {
    expect(generateProjectAcronym("Web Platform")).toBe("WP")
    expect(generateProjectAcronym("Core API Engine")).toBe("CA")
    expect(generateProjectAcronym("  CRM  ")).toBe("C")
    expect(generateProjectAcronym("")).toBe("")
  })

  it("builds legacy /frontend URLs for unmigrated project sections", () => {
    expect(getLegacyProjectBoardUrl(1, 11)).toBe(
      "/organizations/1/projects/11/table"
    )
    expect(getLegacyProjectIssueListUrl(1, 11)).toBe(
      "/organizations/1/projects/11/list"
    )
    expect(getLegacyProjectSprintsUrl(1, 11)).toBe(
      "/organizations/1/projects/11/sprints"
    )
    expect(getLegacyProjectSettingsUrl(1, 11)).toBe(
      "/organizations/1/projects/11/settings"
    )
    expect(getLegacyProjectIssueUrl(1, 11, 99)).toBe(
      "/organizations/1/projects/11/issues/99"
    )
  })
})
