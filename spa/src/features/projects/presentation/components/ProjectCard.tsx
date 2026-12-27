import * as React from "react"
import { Users } from "lucide-react"
import { useUserContext } from "@/features/authentication"
import {
  canManageOrganization,
  type OrganizationMember,
} from "@/features/organizations"
import { m } from "@/paraglide/messages"
import {
  CardDescription,
  CardTitle,
  InteractiveCard,
  InteractiveCardAction,
  InteractiveCardContent,
  InteractiveCardHeader,
  InteractiveCardLink,
} from "@/shared/ui"
import type { Project } from "../../domain/models/project"
import { canInviteProjectMembers } from "../../domain/services/project-permissions"
import { useProjectMembersQuery } from "../hooks/use-projects"
import { ProjectAvatar } from "./ProjectAvatar"
import { ProjectCardMenu } from "./ProjectCardMenu"

export interface ProjectCardProps {
  readonly organizationId: number
  readonly project: Project
  readonly organizationMembers?: readonly OrganizationMember[]
  readonly isLoadingOrganizationMembers?: boolean
  readonly organizationMembersError?: boolean
  readonly onRetryOrganizationMembers?: () => void
}

function formatMemberCount(count: number): string {
  if (count === 1) {
    return m.projects_member_count_one()
  }
  return m.projects_member_count_other({ count: String(count) })
}

export function ProjectCard({
  organizationId,
  project,
  organizationMembers = [],
  isLoadingOrganizationMembers = false,
  organizationMembersError = false,
  onRetryOrganizationMembers,
}: ProjectCardProps) {
  const userContext = useUserContext()
  const currentUser = userContext?.user
  const [inviteDialogOpen, setInviteDialogOpen] = React.useState(false)

  const isOrgManager = canManageOrganization(organizationMembers, currentUser)
  const shouldLoadProjectMembers =
    Boolean(currentUser) && (!isOrgManager || inviteDialogOpen)
  const projectMembersQuery = useProjectMembersQuery(
    project.id,
    shouldLoadProjectMembers
  )
  const projectMembers = projectMembersQuery.data ?? []

  const canManage = canInviteProjectMembers({
    projectMembers,
    currentUserId: currentUser?.id,
    currentUserRoles: currentUser?.roles,
    canManageOrganization: isOrgManager,
  })

  return (
    <InteractiveCard>
      <InteractiveCardLink
        aria-label={m.projects_card_open_aria_label({ name: project.name })}
        to="/organizations/$organizationId/projects/$projectId/summary"
        params={{
          organizationId: String(organizationId),
          projectId: String(project.id),
        }}
      />
      <InteractiveCardHeader>
        <div className="flex min-w-0 items-center gap-3">
          <ProjectAvatar
            name={project.name}
            imageUrl={project.imageUrl}
            size="responsive"
            decorative
          />
          <div className="min-w-0">
            <CardTitle className="truncate text-xl">{project.name}</CardTitle>
            <CardDescription>{m.projects_card_subtitle()}</CardDescription>
          </div>
        </div>
        {canManage && (
          <InteractiveCardAction>
            <ProjectCardMenu
              organizationId={organizationId}
              projectId={project.id}
              projectName={project.name}
              existingMembers={projectMembers}
              organizationMembers={organizationMembers}
              isLoadingCandidates={
                isLoadingOrganizationMembers || projectMembersQuery.isLoading
              }
              candidatesError={
                organizationMembersError || projectMembersQuery.isError
              }
              onRetryCandidates={() => {
                if (organizationMembersError) {
                  onRetryOrganizationMembers?.()
                }
                if (projectMembersQuery.isError) {
                  void projectMembersQuery.refetch()
                }
              }}
              inviteDialogOpen={inviteDialogOpen}
              onInviteDialogOpenChange={setInviteDialogOpen}
            />
          </InteractiveCardAction>
        )}
      </InteractiveCardHeader>
      <InteractiveCardContent className="space-y-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>{formatMemberCount(project.memberCount)}</span>
        </div>
      </InteractiveCardContent>
    </InteractiveCard>
  )
}
