import * as React from "react"
import { Link, useNavigate } from "@tanstack/react-router"
import { ArrowLeftIcon, Loader2Icon } from "lucide-react"
import { useUserContext } from "@/features/authentication"
import {
  canManageOrganization,
  useOrganizationMembersQuery,
} from "@/features/organizations"
import { useProjectMembersQuery } from "@/features/projects"
import { m } from "@/paraglide/messages"
import { Button } from "@/shared/ui"
import {
  canCreateIssueComment,
  canDeleteProjectIssue,
} from "../../../domain/services/issue-permissions"
import { canEditProjectIssues } from "../../../domain/services/kanban-board"
import { canManageProjectSprints } from "../../../domain/services/sprints"
import {
  useIssueDetailQuery,
  useIssueDetailRealtimeSync,
} from "../../hooks/use-issue-details"
import {
  useIssueResolutionsQuery,
  useIssueStatusesQuery,
  useIssueTypesQuery,
  useProjectSprintsQuery,
} from "../../hooks/use-issues"
import { IssueAttachmentsSection } from "./IssueAttachmentsSection"
import { IssueCommentsSection } from "./IssueCommentsSection"
import { IssueDangerZoneCard } from "./IssueDangerZoneCard"
import { IssueDetailErrorState } from "./IssueDetailErrorState"
import { IssueDetailsForm } from "./IssueDetailsForm"
import { IssueRelationsSection } from "./IssueRelationsSection"
import { IssueSprintField } from "./IssueSprintField"

export type IssueDetailSource = "board" | "list" | "sprints"

export interface IssueDetailsViewProps {
  readonly organizationId: number
  readonly projectId: number
  readonly issueId: number
  readonly from?: IssueDetailSource
}

export function IssueDetailsView({
  organizationId,
  projectId,
  issueId,
  from,
}: IssueDetailsViewProps) {
  const navigate = useNavigate()
  const userContext = useUserContext()
  const user = userContext?.user ?? null

  const issueQuery = useIssueDetailQuery(issueId)
  const statusesQuery = useIssueStatusesQuery(projectId)
  const typesQuery = useIssueTypesQuery(projectId)
  const resolutionsQuery = useIssueResolutionsQuery(projectId)
  const sprintsQuery = useProjectSprintsQuery(projectId)
  const projectMembersQuery = useProjectMembersQuery(projectId)
  const organizationMembersQuery = useOrganizationMembersQuery(organizationId)

  useIssueDetailRealtimeSync(projectId, issueId)

  const canManageOrg = React.useMemo(
    () => canManageOrganization(organizationMembersQuery.data ?? [], user),
    [organizationMembersQuery.data, user]
  )

  const permissionContext = React.useMemo(
    () => ({
      projectMembers: projectMembersQuery.data ?? [],
      currentUserId: user?.id,
      currentUserRoles: user?.roles ?? [],
      canManageOrganization: canManageOrg,
    }),
    [projectMembersQuery.data, user?.id, user?.roles, canManageOrg]
  )

  const canEdit = canEditProjectIssues(permissionContext)
  const canDelete = canDeleteProjectIssue(permissionContext)
  const canComment = canCreateIssueComment(permissionContext)
  const canManageSprints = canManageProjectSprints(permissionContext)

  if (issueQuery.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
        <Loader2Icon className="size-5 animate-spin" aria-hidden="true" />
        <span>{m.issue_detail_loading()}</span>
      </div>
    )
  }

  if (issueQuery.isError) {
    const kind =
      issueQuery.error.kind === "not_found"
        ? "not_found"
        : issueQuery.error.kind === "forbidden"
          ? "forbidden"
          : "unexpected"

    return (
      <IssueDetailErrorState
        organizationId={organizationId}
        projectId={projectId}
        kind={kind}
        onRetry={() => void issueQuery.refetch()}
      />
    )
  }

  const issue = issueQuery.data
  if (
    !issue ||
    issue.isArchived ||
    (issue.projectId > 0 && issue.projectId !== projectId)
  ) {
    return (
      <IssueDetailErrorState
        organizationId={organizationId}
        projectId={projectId}
        kind="not_found"
      />
    )
  }

  const statuses = statusesQuery.data ?? []
  const types = typesQuery.data ?? []
  const resolutions = resolutionsQuery.data ?? []
  const sprints = sprintsQuery.data ?? []
  const projectMembers = projectMembersQuery.data ?? []

  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 px-2 text-muted-foreground"
          render={
            <Link
              to={
                from === "board"
                  ? "/organizations/$organizationId/projects/$projectId/table"
                  : from === "list"
                    ? "/organizations/$organizationId/projects/$projectId/list"
                    : from === "sprints"
                      ? "/organizations/$organizationId/projects/$projectId/sprints"
                      : "/organizations/$organizationId/projects/$projectId/summary"
              }
              params={{
                organizationId: String(organizationId),
                projectId: String(projectId),
              }}
            />
          }
        >
          <ArrowLeftIcon className="size-4" aria-hidden="true" />
          <span>
            {from === "board"
              ? m.issue_detail_back_to_board()
              : from === "list"
                ? m.issue_detail_back_to_list()
                : from === "sprints"
                  ? m.issue_detail_back_to_sprints()
                  : m.issue_detail_back_to_summary()}
          </span>
        </Button>
      </div>

      <IssueDetailsForm
        organizationId={organizationId}
        projectId={projectId}
        issue={issue}
        statuses={statuses}
        types={types}
        resolutions={resolutions}
        projectMembers={projectMembers}
        canEdit={canEdit}
        relationsSlot={
          <IssueRelationsSection
            organizationId={organizationId}
            projectId={projectId}
            childrenIssues={issue.children}
            relatedByIssues={issue.relatedByIssues}
          />
        }
        attachmentsSlot={
          <IssueAttachmentsSection
            issueId={issue.id}
            issueIri={issue.iri}
            attachments={issue.attachments}
            canEdit={canEdit}
          />
        }
        sprintsSlot={
          <IssueSprintField
            organizationId={organizationId}
            projectId={projectId}
            issue={issue}
            sprints={sprints}
            isLoadingSprints={sprintsQuery.isLoading}
            canManageSprints={canManageSprints}
          />
        }
      />

      <IssueCommentsSection
        issueId={issue.id}
        canCreateComment={canComment}
        permissionContext={permissionContext}
      />

      {canDelete && (
        <IssueDangerZoneCard
          projectId={projectId}
          issueId={issue.id}
          issueKey={issue.key}
          onArchived={() => {
            void navigate({
              to: "/organizations/$organizationId/projects/$projectId/table",
              params: {
                organizationId: String(organizationId),
                projectId: String(projectId),
              },
              replace: true,
            })
          }}
        />
      )}
    </div>
  )
}
