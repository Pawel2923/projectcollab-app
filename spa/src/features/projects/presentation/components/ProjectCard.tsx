import * as React from "react"
import { Link } from "@tanstack/react-router"
import { Users } from "lucide-react"
import { useUserContext } from "@/features/authentication"
import {
  canManageOrganization,
  type OrganizationMember,
} from "@/features/organizations"
import { m } from "@/paraglide/messages"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/shared/ui"
import type { Project } from "../../domain/models/project"
import { canInviteProjectMembers } from "../../domain/services/project-permissions"
import { useProjectMembersQuery } from "../hooks/use-projects"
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
    <Card className="relative transition-colors hover:bg-hover">
      <Link
        aria-label={m.projects_card_open_aria_label({ name: project.name })}
        className="absolute inset-0 z-10 rounded-xl"
        to="/organizations/$organizationId/projects/$projectId/summary"
        params={{
          organizationId: String(organizationId),
          projectId: String(project.id),
        }}
      />
      <CardHeader className="pointer-events-none relative">
        <CardTitle className="text-xl">{project.name}</CardTitle>
        <CardDescription>{m.projects_card_subtitle()}</CardDescription>
        {canManage && (
          <CardAction className="pointer-events-auto relative z-20">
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
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="pointer-events-none relative z-0 space-y-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="h-4 w-4" aria-hidden="true" />
          <span>{formatMemberCount(project.memberCount)}</span>
        </div>
      </CardContent>
    </Card>
  )
}
