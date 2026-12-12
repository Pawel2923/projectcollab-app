// Domain public models & helpers
export {
  DEFAULT_INVITE_PROJECT_ROLE,
  DEFAULT_PROJECTS_PAGE_SIZE,
  PROJECT_ASSIGNABLE_ROLES,
  type PaginatedProjects,
  type Project,
  type ProjectAssignableRole,
  type ProjectIssuePriority,
  type ProjectIssueStatus,
  type ProjectMember,
  type ProjectMemberCandidate,
  type ProjectMemberUser,
  type ProjectOverviewIssue,
  type ProjectOverviewMetrics,
  type ProjectOverviewSnapshot,
  type ProjectRoleValue,
  type ProjectStatusCount,
  type ProjectSummarySprint,
} from "./domain/models/project"
export {
  DEFAULT_REPORT_FORMAT,
  DEFAULT_REPORT_TYPE,
  REPORT_FORMATS,
  REPORT_TYPES,
  type ProjectReport,
  type ReportFormat,
  type ReportType,
} from "./domain/models/report"
export {
  DEFAULT_GANTT_SPRINT_FILTER,
  DEFAULT_GANTT_VIEW_RANGE,
  GANTT_VIEW_RANGES,
  type GanttNavigationDirection,
  type GanttSprintFilter,
  type GanttSprintGroup,
  type GanttTaskBarPosition,
  type GanttTimeline,
  type GanttTimelineColumn,
  type GanttViewRange,
  type GroupedGanttIssues,
} from "./domain/models/gantt"
export {
  formatUtcDateParam,
  parseGanttAnchorDate,
  parseGanttSprintFilter,
  parseGanttViewRange,
  serializeGanttAnchorDate,
  serializeGanttSprintFilter,
  serializeGanttViewRange,
  shiftGanttAnchorDate,
} from "./domain/services/project-gantt"
export {
  calculateProjectsTotalPages,
  filterProjectsByName,
  generateProjectAcronym,
  getLegacyProjectBoardUrl,
  getLegacyProjectIssueListUrl,
  getLegacyProjectIssueUrl,
  normalizeProjectsPage,
  parseProjectId,
} from "./domain/services/project-filtering"
export {
  canArchiveProject,
  canChangeProjectMemberRole,
  canInviteProjectMembers,
  canManageProject,
  canManageProjectMemberRoles,
  canRemoveProjectMember,
  filterInvitableProjectCandidates,
} from "./domain/services/project-permissions"
export {
  calculateProjectOverviewMetrics,
  formatTrackedDuration,
} from "./domain/services/project-overview"

// Application query keys
export { projectKeys } from "./application/project-keys"
export { useProjectMembersQuery } from "./presentation/hooks/use-projects"

// Presentation
export {
  OrganizationProjectsView,
  type OrganizationProjectsViewProps,
} from "./presentation/components/OrganizationProjectsView"
export {
  ProjectDetailsLayout,
  type ProjectDetailsLayoutProps,
} from "./presentation/components/ProjectDetailsLayout"
export {
  ProjectDetailErrorState,
  type ProjectDetailErrorStateProps,
} from "./presentation/components/ProjectDetailErrorState"
export {
  ProjectGanttView,
  type ProjectGanttViewProps,
} from "./presentation/components/ProjectGanttView"
export {
  ProjectOverviewView,
  type ProjectOverviewViewProps,
} from "./presentation/components/ProjectOverviewView"
export {
  ProjectReportsView,
  type ProjectReportsViewProps,
} from "./presentation/components/ProjectReportsView"
export {
  ProjectSummaryLayout,
  type ProjectSummaryLayoutProps,
} from "./presentation/components/ProjectSummaryLayout"
export {
  ProjectSettingsView,
  type ProjectSettingsViewProps,
} from "./presentation/components/ProjectSettingsView"
