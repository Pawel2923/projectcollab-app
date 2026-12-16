import { describe, expect, it } from "vitest"
import type { UtcIsoString } from "@/shared/datetime"
import type { BoardIssue } from "../models/issue"
import {
  ISSUE_LIST_ROOT_DROP_ID,
  applyOptimisticIssueReparent,
  buildIssueListTree,
  collectIssueSubtree,
  flattenVisibleIssueTree,
  isDescendantIssue,
  orderIssuesByIds,
  reorderIssueIds,
  reorderIssueIdsRelative,
  resolveIssueReparentTarget,
  resolveIssueRowDropZone,
} from "./issue-list-tree"

function makeIssue(overrides: Partial<BoardIssue> = {}): BoardIssue {
  const id = overrides.id ?? 1
  return {
    id,
    iri: overrides.iri ?? `/core-api/issues/${id}`,
    key: overrides.key ?? `PROJ-${id}`,
    title: overrides.title ?? `Issue ${id}`,
    description: null,
    statusIri: "/core-api/issue_statuses/1",
    statusId: 1,
    typeIri: "/core-api/issue_types/1",
    resolutionIri: null,
    priority: "medium",
    estimatedMinutes: null,
    loggedMinutes: null,
    startDate: null,
    endDate: null,
    createdAt: "2026-12-01T10:00:00Z" as UtcIsoString,
    reporter: null,
    assignees: [],
    parentIssueIri: null,
    sprintAssignments: [],
    isArchived: false,
    ...overrides,
  }
}

describe("buildIssueListTree and flattenVisibleIssueTree", () => {
  it("groups child issues under their parent and excludes archived issues", () => {
    const parent = makeIssue({ id: 1 })
    const child = makeIssue({ id: 2, parentIssueIri: parent.iri })
    const archivedChild = makeIssue({
      id: 3,
      parentIssueIri: parent.iri,
      isArchived: true,
    })

    const tree = buildIssueListTree([parent, child, archivedChild])
    expect(tree.topLevel.map((i) => i.id)).toEqual([1])
    expect(tree.childrenByParentIri.get(parent.iri)?.map((i) => i.id)).toEqual([
      2,
    ])
  })

  it("promotes orphaned children to top-level when their parent is absent from the filtered result", () => {
    const orphanChild = makeIssue({
      id: 10,
      parentIssueIri: "/core-api/issues/999",
    })
    const grandChild = makeIssue({
      id: 11,
      parentIssueIri: orphanChild.iri,
    })

    const tree = buildIssueListTree([orphanChild, grandChild])
    expect(tree.topLevel.map((i) => i.id)).toEqual([10])

    const collapsed = flattenVisibleIssueTree(tree, new Set())
    expect(collapsed).toHaveLength(1)
    expect(collapsed[0]).toMatchObject({
      issue: orphanChild,
      depth: 0,
      hasChildren: true,
      isExpanded: false,
      childCount: 1,
    })

    const expanded = flattenVisibleIssueTree(tree, new Set([10]))
    expect(
      expanded.map((row) => ({ id: row.issue.id, depth: row.depth }))
    ).toEqual([
      { id: 10, depth: 0 },
      { id: 11, depth: 1 },
    ])
  })

  it("only includes descendants of expanded parents when flattening multi-level trees", () => {
    const root = makeIssue({ id: 1 })
    const child = makeIssue({ id: 2, parentIssueIri: root.iri })
    const grandChild = makeIssue({ id: 3, parentIssueIri: child.iri })

    const tree = buildIssueListTree([root, child, grandChild])

    const rootExpandedOnly = flattenVisibleIssueTree(tree, new Set([1]))
    expect(
      rootExpandedOnly.map((row) => ({
        id: row.issue.id,
        depth: row.depth,
        hasChildren: row.hasChildren,
        isExpanded: row.isExpanded,
      }))
    ).toEqual([
      { id: 1, depth: 0, hasChildren: true, isExpanded: true },
      { id: 2, depth: 1, hasChildren: true, isExpanded: false },
    ])

    const allExpanded = flattenVisibleIssueTree(tree, new Set([1, 2]))
    expect(
      allExpanded.map((row) => ({ id: row.issue.id, depth: row.depth }))
    ).toEqual([
      { id: 1, depth: 0 },
      { id: 2, depth: 1 },
      { id: 3, depth: 2 },
    ])
  })

  it("handles cyclic parent references safely without infinite recursion", () => {
    const a = makeIssue({ id: 1, parentIssueIri: "/core-api/issues/2" })
    const b = makeIssue({ id: 2, parentIssueIri: "/core-api/issues/1" })

    const tree = buildIssueListTree([a, b])
    const rows = flattenVisibleIssueTree(tree, new Set([1, 2]))
    expect(rows.map((r) => r.issue.id).sort()).toEqual([1, 2])
  })
})

describe("collectIssueSubtree", () => {
  it("returns active descendants at every depth and excludes archived issues", () => {
    const root = makeIssue({ id: 1 })
    const child = makeIssue({ id: 2, parentIssueIri: root.iri })
    const grandchild = makeIssue({ id: 3, parentIssueIri: child.iri })
    const archivedChild = makeIssue({
      id: 4,
      parentIssueIri: root.iri,
      isArchived: true,
    })

    expect(
      collectIssueSubtree(root, [root, child, grandchild, archivedChild])
    ).toEqual([root, child, grandchild])
  })
})

describe("isDescendantIssue", () => {
  it("detects direct and transitive descendants", () => {
    const a = makeIssue({ id: 1 })
    const b = makeIssue({ id: 2, parentIssueIri: a.iri })
    const c = makeIssue({ id: 3, parentIssueIri: b.iri })
    const d = makeIssue({ id: 4 })
    const issues = [a, b, c, d]

    expect(isDescendantIssue(issues, a.iri, b.iri)).toBe(true)
    expect(isDescendantIssue(issues, a.iri, c.iri)).toBe(true)
    expect(isDescendantIssue(issues, c.iri, a.iri)).toBe(false)
    expect(isDescendantIssue(issues, a.iri, d.iri)).toBe(false)
    expect(isDescendantIssue(issues, a.iri, a.iri)).toBe(false)
  })
})

describe("resolveIssueReparentTarget", () => {
  it("resolves nesting an issue under another valid issue", () => {
    const a = makeIssue({ id: 1 })
    const b = makeIssue({ id: 2 })

    expect(resolveIssueReparentTarget([a, b], b.iri, a.iri)).toEqual({
      issueId: 2,
      targetParentIssueId: 1,
      targetParentIri: a.iri,
    })
  })

  it("resolves promoting a nested issue to top-level via the root drop zone", () => {
    const a = makeIssue({ id: 1 })
    const b = makeIssue({ id: 2, parentIssueIri: a.iri })

    expect(
      resolveIssueReparentTarget([a, b], b.iri, ISSUE_LIST_ROOT_DROP_ID)
    ).toEqual({
      issueId: 2,
      targetParentIssueId: null,
      targetParentIri: null,
    })
  })

  it("returns null when promoting an already top-level issue to root", () => {
    const a = makeIssue({ id: 1, parentIssueIri: null })
    expect(
      resolveIssueReparentTarget([a], a.iri, ISSUE_LIST_ROOT_DROP_ID)
    ).toBeNull()
  })

  it("returns null on self-drop, no-op drop onto current parent, or cycle-creating drop", () => {
    const a = makeIssue({ id: 1 })
    const b = makeIssue({ id: 2, parentIssueIri: a.iri })
    const c = makeIssue({ id: 3, parentIssueIri: b.iri })
    const issues = [a, b, c]

    expect(resolveIssueReparentTarget(issues, a.iri, a.iri)).toBeNull()
    expect(resolveIssueReparentTarget(issues, b.iri, a.iri)).toBeNull()
    expect(resolveIssueReparentTarget(issues, a.iri, b.iri)).toBeNull()
    expect(resolveIssueReparentTarget(issues, a.iri, c.iri)).toBeNull()
  })
})

describe("applyOptimisticIssueReparent", () => {
  it("immutably updates parentIssueIri for only the target issue", () => {
    const a = makeIssue({ id: 1 })
    const b = makeIssue({ id: 2 })
    const updated = applyOptimisticIssueReparent([a, b], 2, a.iri)

    expect(updated[0]).toBe(a)
    expect(updated[1]?.parentIssueIri).toBe(a.iri)
    expect(b.parentIssueIri).toBeNull()
  })
})

describe("orderIssuesByIds and reorderIssueIds", () => {
  it("orders issues by preferred IDs and appends any unlisted issues at the end", () => {
    const i1 = makeIssue({ id: 1 })
    const i2 = makeIssue({ id: 2 })
    const i3 = makeIssue({ id: 3 })

    expect(orderIssuesByIds([i1, i2, i3], []).map((i) => i.id)).toEqual([
      1, 2, 3,
    ])
    expect(orderIssuesByIds([i1, i2, i3], [3, 1, 99]).map((i) => i.id)).toEqual(
      [3, 1, 2]
    )
  })

  it("reorders issue IDs when moving an active issue to an over issue position", () => {
    const i1 = makeIssue({ id: 1 })
    const i2 = makeIssue({ id: 2 })
    const i3 = makeIssue({ id: 3 })

    expect(reorderIssueIds([i1, i2, i3], 3, 1)).toEqual([3, 1, 2])
    expect(reorderIssueIds([i1, i2, i3], 1, 3)).toEqual([2, 3, 1])
    expect(reorderIssueIds([i1, i2, i3], 2, 2)).toEqual([1, 2, 3])
    expect(reorderIssueIds([i1, i2, i3], 99, 1)).toEqual([1, 2, 3])
  })

  it("reorders issue IDs before or after a target issue", () => {
    const i1 = makeIssue({ id: 1 })
    const i2 = makeIssue({ id: 2 })
    const i3 = makeIssue({ id: 3 })

    // Move 3 before 2 -> [1, 3, 2]
    expect(reorderIssueIdsRelative([i1, i2, i3], 3, 2, "before")).toEqual([
      1, 3, 2,
    ])
    // Move 1 after 2 -> [2, 1, 3]
    expect(reorderIssueIdsRelative([i1, i2, i3], 1, 2, "after")).toEqual([
      2, 1, 3,
    ])
    // Move 1 before 3 -> [2, 1, 3]
    expect(reorderIssueIdsRelative([i1, i2, i3], 1, 3, "before")).toEqual([
      2, 1, 3,
    ])
  })
})

describe("resolveIssueRowDropZone", () => {
  it("resolves top edge, center, and bottom edge when both reorder and reparent are allowed", () => {
    const base = {
      rectTop: 100,
      rectHeight: 40,
      allowReorder: true,
      allowReparent: true,
    }

    expect(resolveIssueRowDropZone({ ...base, pointerY: 104 })).toBe("before")
    expect(resolveIssueRowDropZone({ ...base, pointerY: 120 })).toBe("center")
    expect(resolveIssueRowDropZone({ ...base, pointerY: 136 })).toBe("after")
  })

  it("only resolves center when sorting is active (allowReorder is false)", () => {
    const base = {
      rectTop: 100,
      rectHeight: 40,
      allowReorder: false,
      allowReparent: true,
    }

    expect(resolveIssueRowDropZone({ ...base, pointerY: 102 })).toBe("center")
    expect(resolveIssueRowDropZone({ ...base, pointerY: 120 })).toBe("center")
    expect(resolveIssueRowDropZone({ ...base, pointerY: 138 })).toBe("center")
  })

  it("only resolves before/after edges when reparenting is disallowed (read-only user)", () => {
    const base = {
      rectTop: 100,
      rectHeight: 40,
      allowReorder: true,
      allowReparent: false,
    }

    expect(resolveIssueRowDropZone({ ...base, pointerY: 115 })).toBe("before")
    expect(resolveIssueRowDropZone({ ...base, pointerY: 125 })).toBe("after")
  })

  it("returns null when neither reorder nor reparent is allowed", () => {
    expect(
      resolveIssueRowDropZone({
        pointerY: 120,
        rectTop: 100,
        rectHeight: 40,
        allowReorder: false,
        allowReparent: false,
      })
    ).toBeNull()
  })
})
