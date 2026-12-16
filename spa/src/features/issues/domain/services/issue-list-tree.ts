import type { BoardIssue } from "../models/issue"

export const ISSUE_LIST_ROOT_DROP_ID = "issue-list-root-drop-zone"

export interface IssueListTree {
  readonly topLevel: readonly BoardIssue[]
  readonly childrenByParentIri: ReadonlyMap<string, readonly BoardIssue[]>
}

export interface IssueListTreeRow {
  readonly issue: BoardIssue
  readonly depth: number
  readonly hasChildren: boolean
  readonly isExpanded: boolean
  readonly childCount: number
}

export interface IssueReparentTarget {
  readonly issueId: number
  readonly targetParentIssueId: number | null
  readonly targetParentIri: string | null
}

function reachesTopLevel(
  issue: BoardIssue,
  byIri: ReadonlyMap<string, BoardIssue>
): boolean {
  const visited = new Set<string>([issue.iri])
  let currentParentIri = issue.parentIssueIri

  while (currentParentIri) {
    if (visited.has(currentParentIri)) {
      return false
    }
    const parent = byIri.get(currentParentIri)
    if (!parent) {
      return true
    }
    visited.add(parent.iri)
    currentParentIri = parent.parentIssueIri
  }

  return true
}

export function buildIssueListTree(
  issues: readonly BoardIssue[]
): IssueListTree {
  const activeIssues = issues.filter((issue) => !issue.isArchived)
  const byIri = new Map<string, BoardIssue>()
  for (const issue of activeIssues) {
    byIri.set(issue.iri, issue)
  }

  const topLevel: BoardIssue[] = []
  const childrenMap = new Map<string, BoardIssue[]>()
  const detachedCycleIssues: BoardIssue[] = []

  for (const issue of activeIssues) {
    const parentIri = issue.parentIssueIri
    const hasParentInList =
      parentIri !== null && parentIri !== issue.iri && byIri.has(parentIri)

    if (!hasParentInList) {
      topLevel.push(issue)
      continue
    }

    if (!reachesTopLevel(issue, byIri)) {
      detachedCycleIssues.push(issue)
      continue
    }

    const existing = childrenMap.get(parentIri)
    if (existing) {
      existing.push(issue)
    } else {
      childrenMap.set(parentIri, [issue])
    }
  }

  // Ensure any issues trapped in a pure cycle are still rendered safely.
  if (detachedCycleIssues.length > 0) {
    const cycleRoots = new Set<string>()
    for (const issue of detachedCycleIssues) {
      const parentIri = issue.parentIssueIri
      if (
        parentIri &&
        !cycleRoots.has(issue.iri) &&
        !cycleRoots.has(parentIri)
      ) {
        topLevel.push(issue)
        cycleRoots.add(issue.iri)
      } else if (parentIri) {
        const existing = childrenMap.get(parentIri)
        if (existing) {
          existing.push(issue)
        } else {
          childrenMap.set(parentIri, [issue])
        }
      } else {
        topLevel.push(issue)
      }
    }
  }

  return {
    topLevel,
    childrenByParentIri: childrenMap,
  }
}

export function collectIssueSubtree(
  rootIssue: BoardIssue,
  issues: readonly BoardIssue[]
): readonly BoardIssue[] {
  const tree = buildIssueListTree([
    ...issues.filter((issue) => issue.id !== rootIssue.id),
    rootIssue,
  ])
  const subtree = [rootIssue]
  const visited = new Set<string>([rootIssue.iri])

  const visitChildren = (parentIri: string) => {
    for (const child of tree.childrenByParentIri.get(parentIri) ?? []) {
      if (visited.has(child.iri)) {
        continue
      }

      visited.add(child.iri)
      subtree.push(child)
      visitChildren(child.iri)
    }
  }

  visitChildren(rootIssue.iri)
  return subtree
}

export function flattenVisibleIssueTree(
  tree: IssueListTree,
  expandedIssueIds: ReadonlySet<number>
): readonly IssueListTreeRow[] {
  const rows: IssueListTreeRow[] = []
  const visitedIds = new Set<number>()

  const visit = (issue: BoardIssue, depth: number) => {
    if (visitedIds.has(issue.id)) {
      return
    }
    visitedIds.add(issue.id)

    const children = (tree.childrenByParentIri.get(issue.iri) ?? []).filter(
      (child) => !visitedIds.has(child.id)
    )
    const hasChildren = children.length > 0
    const isExpanded = hasChildren && expandedIssueIds.has(issue.id)

    rows.push({
      issue,
      depth,
      hasChildren,
      isExpanded,
      childCount: children.length,
    })

    if (isExpanded) {
      for (const child of children) {
        visit(child, depth + 1)
      }
    }
  }

  for (const rootIssue of tree.topLevel) {
    visit(rootIssue, 0)
  }

  return rows
}

export function isDescendantIssue(
  issues: readonly BoardIssue[],
  ancestorIri: string,
  candidateIri: string
): boolean {
  if (!ancestorIri || !candidateIri || ancestorIri === candidateIri) {
    return false
  }

  const byIri = new Map<string, BoardIssue>()
  for (const issue of issues) {
    byIri.set(issue.iri, issue)
  }

  const visited = new Set<string>()
  let current = byIri.get(candidateIri)

  while (current?.parentIssueIri) {
    if (visited.has(current.iri)) {
      return false
    }
    visited.add(current.iri)

    if (current.parentIssueIri === ancestorIri) {
      return true
    }

    current = byIri.get(current.parentIssueIri)
  }

  return false
}

export function resolveIssueReparentTarget(
  issues: readonly BoardIssue[],
  activeIssueIri: string,
  overId: string
): IssueReparentTarget | null {
  const activeIssue = issues.find((item) => item.iri === activeIssueIri)
  if (!activeIssue) {
    return null
  }

  if (overId === ISSUE_LIST_ROOT_DROP_ID) {
    if (activeIssue.parentIssueIri === null) {
      return null
    }
    return {
      issueId: activeIssue.id,
      targetParentIssueId: null,
      targetParentIri: null,
    }
  }

  const targetIssue = issues.find((item) => item.iri === overId)
  if (!targetIssue || targetIssue.isArchived) {
    return null
  }

  if (targetIssue.iri === activeIssue.iri) {
    return null
  }

  if (activeIssue.parentIssueIri === targetIssue.iri) {
    return null
  }

  if (isDescendantIssue(issues, activeIssue.iri, targetIssue.iri)) {
    return null
  }

  return {
    issueId: activeIssue.id,
    targetParentIssueId: targetIssue.id,
    targetParentIri: targetIssue.iri,
  }
}

export function applyOptimisticIssueReparent(
  issues: readonly BoardIssue[],
  issueId: number,
  targetParentIri: string | null
): readonly BoardIssue[] {
  return issues.map((issue) =>
    issue.id === issueId
      ? {
          ...issue,
          parentIssueIri: targetParentIri,
        }
      : issue
  )
}

export function orderIssuesByIds(
  issues: readonly BoardIssue[],
  preferredOrderIds: readonly number[]
): readonly BoardIssue[] {
  if (preferredOrderIds.length === 0) {
    return issues
  }

  const byId = new Map<number, BoardIssue>()
  for (const issue of issues) {
    byId.set(issue.id, issue)
  }

  const ordered: BoardIssue[] = []
  const seen = new Set<number>()

  for (const id of preferredOrderIds) {
    const match = byId.get(id)
    if (match && !seen.has(id)) {
      ordered.push(match)
      seen.add(id)
    }
  }

  for (const issue of issues) {
    if (!seen.has(issue.id)) {
      ordered.push(issue)
    }
  }

  return ordered
}

export function reorderIssueIds(
  issues: readonly BoardIssue[],
  activeId: number,
  overId: number
): readonly number[] {
  const currentIds = issues.map((issue) => issue.id)
  if (activeId === overId) {
    return currentIds
  }

  const fromIndex = currentIds.indexOf(activeId)
  const toIndex = currentIds.indexOf(overId)
  if (fromIndex < 0 || toIndex < 0) {
    return currentIds
  }

  const next = [...currentIds]
  const [moved] = next.splice(fromIndex, 1)
  if (moved !== undefined) {
    next.splice(toIndex, 0, moved)
  }
  return next
}

export function reorderIssueIdsRelative(
  issues: readonly BoardIssue[],
  activeId: number,
  overId: number,
  position: "before" | "after"
): readonly number[] {
  const currentIds = issues.map((issue) => issue.id)
  if (activeId === overId) {
    return currentIds
  }

  const fromIndex = currentIds.indexOf(activeId)
  if (fromIndex < 0 || !currentIds.includes(overId)) {
    return currentIds
  }

  const withoutActive = currentIds.filter((id) => id !== activeId)
  const targetIndex = withoutActive.indexOf(overId)
  if (targetIndex < 0) {
    return currentIds
  }

  const insertIndex = position === "before" ? targetIndex : targetIndex + 1
  const next = [...withoutActive]
  next.splice(insertIndex, 0, activeId)
  return next
}

export type IssueRowDropZone = "before" | "center" | "after"

export interface ResolveIssueRowDropZoneParams {
  readonly pointerY: number | null
  readonly rectTop: number
  readonly rectHeight: number
  readonly allowReorder: boolean
  readonly allowReparent: boolean
}

export function resolveIssueRowDropZone({
  pointerY,
  rectTop,
  rectHeight,
  allowReorder,
  allowReparent,
}: ResolveIssueRowDropZoneParams): IssueRowDropZone | null {
  if (!allowReorder && !allowReparent) {
    return null
  }

  if (!allowReorder) {
    return "center"
  }

  if (pointerY === null || rectHeight <= 0) {
    return allowReparent ? "center" : "after"
  }

  const ratio = (pointerY - rectTop) / rectHeight

  if (!allowReparent) {
    return ratio < 0.5 ? "before" : "after"
  }

  if (ratio < 0.25) {
    return "before"
  }
  if (ratio > 0.75) {
    return "after"
  }
  return "center"
}
