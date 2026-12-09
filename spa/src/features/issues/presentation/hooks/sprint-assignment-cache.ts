import type { QueryClient, QueryKey } from "@tanstack/react-query"
import { issueKeys } from "../../application/issue-keys"
import type { MoveIssueToSprintCommand } from "../../application/use-cases/move-issue-to-sprint.use-case"
import type {
  BoardIssue,
  IssueDetail,
  IssueSprintAssignment,
} from "../../domain/models/issue"
import { collectIssueSubtree } from "../../domain/services/issue-list-tree"

interface IssueListCacheSnapshot {
  readonly queryKey: QueryKey
  readonly issues: readonly BoardIssue[] | undefined
}

interface IssueDetailCacheSnapshot {
  readonly queryKey: QueryKey
  readonly issue: IssueDetail | undefined
}

export interface SprintAssignmentCacheSnapshot {
  readonly issueLists: readonly IssueListCacheSnapshot[]
  readonly issueDetails: readonly IssueDetailCacheSnapshot[]
}

type IssueListScope =
  | { readonly type: "sprint"; readonly sprintId: number }
  | { readonly type: "backlog" }
  | null

function getIssueListScope(queryKey: QueryKey): IssueListScope {
  if (queryKey[3] === "backlog") {
    return { type: "backlog" }
  }
  if (queryKey[3] === "sprint" && typeof queryKey[4] === "number") {
    return { type: "sprint", sprintId: queryKey[4] }
  }
  return null
}

function assignToTargetSprint(
  issue: BoardIssue,
  targetSprint: MoveIssueToSprintCommand["targetSprint"]
): BoardIssue {
  const archivedAssignments: IssueSprintAssignment[] = [
    ...issue.sprintAssignments.filter((assignment) => assignment.isArchived),
  ]

  if (!targetSprint) {
    return { ...issue, sprintAssignments: archivedAssignments }
  }

  const targetAssignment = issue.sprintAssignments.find(
    (assignment) =>
      assignment.sprintId === targetSprint.id && !assignment.isArchived
  )

  return {
    ...issue,
    sprintAssignments: [
      ...archivedAssignments,
      targetAssignment ?? {
        id: -issue.id,
        sprintId: targetSprint.id,
        sprintIri: targetSprint.iri,
        isArchived: false,
      },
    ],
  }
}

function belongsInTargetCollection(
  scope: IssueListScope,
  targetSprint: MoveIssueToSprintCommand["targetSprint"]
): boolean {
  if (scope?.type === "backlog") {
    return targetSprint === null
  }
  return scope?.type === "sprint" && targetSprint?.id === scope.sprintId
}

export function applyOptimisticSprintAssignment(
  queryClient: QueryClient,
  command: MoveIssueToSprintCommand
): SprintAssignmentCacheSnapshot {
  const issueLists = queryClient.getQueriesData<readonly BoardIssue[]>({
    queryKey: issueKeys.projectIssues(command.projectId),
  })
  const issueDetails = queryClient.getQueriesData<IssueDetail>({
    queryKey: issueKeys.details(),
  })
  const snapshot: SprintAssignmentCacheSnapshot = {
    issueLists: issueLists.map(([queryKey, issues]) => ({ queryKey, issues })),
    issueDetails: issueDetails.map(([queryKey, issue]) => ({
      queryKey,
      issue,
    })),
  }

  const cachedIssuesById = new Map<number, BoardIssue>()
  for (const [, issue] of issueDetails) {
    if (issue) {
      cachedIssuesById.set(issue.id, issue)
    }
  }
  for (const [, issues] of issueLists) {
    for (const issue of issues ?? []) {
      cachedIssuesById.set(issue.id, issue)
    }
  }
  cachedIssuesById.set(command.issue.id, command.issue)

  const affectedIssues = collectIssueSubtree(command.issue, [
    ...cachedIssuesById.values(),
  ])
  const affectedIssueIds = new Set(affectedIssues.map((issue) => issue.id))
  const optimisticIssues = new Map(
    affectedIssues.map((issue) => [
      issue.id,
      assignToTargetSprint(issue, command.targetSprint),
    ])
  )

  for (const [queryKey, cachedIssues] of issueLists) {
    if (!cachedIssues) {
      continue
    }

    const scope = getIssueListScope(queryKey)
    let updatedIssues = cachedIssues
      .map((issue) => optimisticIssues.get(issue.id) ?? issue)
      .filter(
        (issue) =>
          !affectedIssueIds.has(issue.id) ||
          scope === null ||
          belongsInTargetCollection(scope, command.targetSprint)
      )

    if (belongsInTargetCollection(scope, command.targetSprint)) {
      const currentIds = new Set(updatedIssues.map((issue) => issue.id))
      updatedIssues = [
        ...updatedIssues,
        ...affectedIssues
          .map((issue) => optimisticIssues.get(issue.id))
          .filter(
            (issue): issue is BoardIssue =>
              issue !== undefined && !currentIds.has(issue.id)
          ),
      ]
    }

    queryClient.setQueryData<readonly BoardIssue[]>(queryKey, updatedIssues)
  }

  for (const [queryKey, issue] of issueDetails) {
    const optimisticIssue = issue ? optimisticIssues.get(issue.id) : undefined
    if (issue && optimisticIssue) {
      queryClient.setQueryData<IssueDetail>(queryKey, {
        ...issue,
        sprintAssignments: optimisticIssue.sprintAssignments,
      })
    }
  }

  return snapshot
}

export function restoreOptimisticSprintAssignment(
  queryClient: QueryClient,
  snapshot: SprintAssignmentCacheSnapshot
): void {
  for (const { queryKey, issues } of snapshot.issueLists) {
    if (issues) {
      queryClient.setQueryData<readonly BoardIssue[]>(queryKey, issues)
    }
  }

  for (const { queryKey, issue } of snapshot.issueDetails) {
    if (issue) {
      queryClient.setQueryData<IssueDetail>(queryKey, issue)
    }
  }
}
