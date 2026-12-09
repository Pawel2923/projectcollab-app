const SPRINT_ASSIGNMENT_DROP_PREFIX = "sprint-assignment:"

export const PRODUCT_BACKLOG_DROP_ID = `${SPRINT_ASSIGNMENT_DROP_PREFIX}backlog`

export function getSprintAssignmentDropId(sprintId: number): string {
  return `${SPRINT_ASSIGNMENT_DROP_PREFIX}${sprintId}`
}

export function parseSprintAssignmentDropId(dropId: string): number | null {
  if (!dropId.startsWith(SPRINT_ASSIGNMENT_DROP_PREFIX)) {
    return null
  }

  const sprintId = Number(dropId.slice(SPRINT_ASSIGNMENT_DROP_PREFIX.length))
  return Number.isInteger(sprintId) && sprintId > 0 ? sprintId : null
}
