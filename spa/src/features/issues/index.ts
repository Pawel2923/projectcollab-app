// Domain public models & helpers
export type {
  BoardIssue,
  IssueComment,
  IssueDetail,
  IssueFilterField,
  IssueFilterOperator,
  IssueFilterOption,
  IssuePriority,
  IssueResolution,
  IssueSortDirection,
  IssueSortField,
  IssueSortOption,
  IssueStatus,
  IssueType,
  IssueUserSummary,
  KanbanColumnGroup,
  ProjectSprint,
  SprintStatus,
} from "./domain/models/issue"
export {
  formatEstimatedTime,
  isValidEstimatedTimeString,
  parseEstimatedTime,
} from "./domain/services/estimated-time"
export {
  canCreateIssueComment,
  canDeleteProjectIssue,
  canManageIssueComment,
  type IssuePermissionContext,
} from "./domain/services/issue-permissions"
export {
  canActivateSprintStatus,
  canManageProjectSprints,
  hasActiveProjectSprint,
  segregateSprintsByStatus,
  type SegregatedSprints,
} from "./domain/services/sprints"
export {
  applyOptimisticIssueStatusMove,
  canCreateProjectIssues,
  canEditProjectIssues,
  findActiveProjectSprint,
  groupIssuesByStatus,
  orderIssueStatuses,
  reorderStatusIds,
  resolveIssueMoveTarget,
} from "./domain/services/kanban-board"

// Application query keys
export { issueKeys } from "./application/issue-keys"

// Presentation
export {
  CreateIssueDialog,
  type CreateIssueDialogProps,
} from "./presentation/components/CreateIssueDialog"
export {
  KanbanBoardView,
  type KanbanBoardViewProps,
} from "./presentation/components/KanbanBoardView"
export {
  IssuesListView,
  type IssuesListViewProps,
} from "./presentation/components/IssuesListView"
export {
  IssuePriorityBadge,
  type IssuePriorityBadgeProps,
} from "./presentation/components/IssuePriorityBadge"
export {
  IssueDetailErrorState,
  type IssueDetailErrorStateProps,
} from "./presentation/components/issue-details/IssueDetailErrorState"
export {
  IssueDetailsView,
  type IssueDetailSource,
  type IssueDetailsViewProps,
} from "./presentation/components/issue-details/IssueDetailsView"
export {
  SprintsView,
  type SprintsViewProps,
} from "./presentation/components/sprints/SprintsView"
