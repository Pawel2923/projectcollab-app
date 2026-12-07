import { describe, expect, it } from "vitest"
import type { IssueFilterOption, IssueSortOption } from "../models/issue"
import {
  buildProjectIssuesSearchParams,
  getDefaultOperatorForField,
  getSupportedOperatorsForField,
  removeIssueFilter,
  removeIssueSort,
  upsertIssueFilter,
  upsertIssueSort,
} from "./issue-query-options"

describe("issue-query-options", () => {
  it("returns field-specific operators and default operator", () => {
    expect(getSupportedOperatorsForField("title")).toEqual(["exact", "partial"])
    expect(getSupportedOperatorsForField("priority")).toEqual(["exact"])
    expect(getSupportedOperatorsForField("endDate")).toEqual([
      "exact",
      "before",
      "after",
    ])
    expect(getSupportedOperatorsForField("estimated")).toEqual([
      "exact",
      "gt",
      "lt",
      "gte",
      "lte",
    ])
    expect(getDefaultOperatorForField("endDate")).toBe("exact")
  })

  it("upserts and removes filters by field", () => {
    const initial: IssueFilterOption[] = [
      { field: "title", operator: "partial", value: "Auth" },
    ]
    const added = upsertIssueFilter(initial, {
      field: "priority",
      operator: "exact",
      value: "high",
    })
    expect(added).toHaveLength(2)

    const updated = upsertIssueFilter(added, {
      field: "title",
      operator: "exact",
      value: "Login",
    })
    expect(updated).toEqual([
      { field: "title", operator: "exact", value: "Login" },
      { field: "priority", operator: "exact", value: "high" },
    ])

    expect(removeIssueFilter(updated, 0)).toEqual([
      { field: "priority", operator: "exact", value: "high" },
    ])
  })

  it("upserts and removes sorts by sortBy field", () => {
    const initial: IssueSortOption[] = [
      { sortBy: "priority", sortOrder: "desc" },
    ]
    const added = upsertIssueSort(initial, {
      sortBy: "endDate",
      sortOrder: "asc",
    })
    expect(added).toHaveLength(2)

    const replaced = upsertIssueSort(added, {
      sortBy: "priority",
      sortOrder: "asc",
    })
    expect(replaced).toEqual([
      { sortBy: "priority", sortOrder: "asc" },
      { sortBy: "endDate", sortOrder: "asc" },
    ])

    expect(removeIssueSort(replaced, 1)).toEqual([
      { sortBy: "priority", sortOrder: "asc" },
    ])
  })

  it("builds API Platform query params for project, sorts, priorities, dates, and estimated durations", () => {
    const params = buildProjectIssuesSearchParams(
      11,
      [
        { sortBy: "priority", sortOrder: "desc" },
        { sortBy: "createdAt", sortOrder: "asc" },
      ],
      [
        { field: "title", operator: "partial", value: "Kanban" },
        { field: "priority", operator: "exact", value: "critical" },
        {
          field: "status",
          operator: "exact",
          value: "/core-api/issue_statuses/2",
        },
        { field: "endDate", operator: "before", value: "2026-12-31" },
        { field: "estimated", operator: "gte", value: "2h 30m" },
      ]
    )

    expect(params.get("projectId")).toBe("11")
    expect(params.get("pagination")).toBe("false")
    expect(params.get("order[priority]")).toBe("desc")
    expect(params.get("order[createdAt]")).toBe("asc")
    expect(params.get("title")).toBe("Kanban")
    expect(params.get("priority")).toBe("4")
    expect(params.get("status")).toBe("/core-api/issue_statuses/2")
    expect(params.get("endDate[before]")).toBe("2026-12-31")
    expect(params.get("estimated[gte]")).toBe("150")
  })

  it("passes raw estimated value when duration string is not in w/d/h/m format", () => {
    const params = buildProjectIssuesSearchParams(
      7,
      [],
      [{ field: "estimated", operator: "lt", value: "90" }]
    )
    expect(params.get("estimated[lt]")).toBe("90")
  })
})
