import * as React from "react"
import { useUserContext } from "@/features/authentication"
import {
  canManageOrganization,
  useOrganizationMembersQuery,
} from "@/features/organizations"
import { canManageProject } from "../../domain/services/project-permissions"
import {
  useProjectMembersQuery,
  useProjectOverviewRealtimeSync,
  useProjectQuery,
} from "../hooks/use-projects"
import { ProjectDetailErrorState } from "./ProjectDetailErrorState"
import { ProjectSideNav } from "./ProjectSideNav"

export interface ProjectDetailsLayoutProps {
  readonly organizationId: number
  readonly projectId: number
  readonly renderPrimaryAction?: (options: {
    readonly compact: boolean
  }) => React.ReactNode
  readonly children: React.ReactNode
}

export function ProjectDetailsLayout({
  organizationId,
  projectId,
  renderPrimaryAction,
  children,
}: ProjectDetailsLayoutProps) {
  const userContext = useUserContext()
  const projectQuery = useProjectQuery(projectId)
  const isOrganizationMismatch =
    projectQuery.data !== undefined &&
    projectQuery.data.organizationId !== 0 &&
    projectQuery.data.organizationId !== organizationId

  const isProjectAccessible = !projectQuery.isError && !isOrganizationMismatch

  const projectMembersQuery = useProjectMembersQuery(
    projectId,
    isProjectAccessible
  )
  const organizationMembersQuery = useOrganizationMembersQuery(organizationId)

  useProjectOverviewRealtimeSync(projectId, isProjectAccessible)

  if (projectQuery.isError) {
    return (
      <ProjectDetailErrorState
        organizationId={organizationId}
        kind={projectQuery.error.kind}
        onRetry={() => void projectQuery.refetch()}
        isRetrying={projectQuery.isFetching}
      />
    )
  }

  if (isOrganizationMismatch) {
    return (
      <ProjectDetailErrorState
        organizationId={organizationId}
        kind="not_found"
      />
    )
  }

  const orgMembers = organizationMembersQuery.data ?? []
  const projectMembers = projectMembersQuery.data ?? []
  const currentUser = userContext?.user
  const canManage = canManageProject({
    projectMembers,
    currentUserId: currentUser?.id ?? null,
    currentUserRoles: currentUser?.roles,
    canManageOrganization: canManageOrganization(orgMembers, currentUser),
  })

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col md:min-h-[calc(100vh-5.25rem)] lg:flex-row">
      <ProjectSideNav
        organizationId={organizationId}
        projectId={projectId}
        projectName={projectQuery.data?.name}
        projectImageUrl={projectQuery.data?.imageUrl}
        isLoadingName={projectQuery.isLoading}
        canManage={canManage}
        renderPrimaryAction={renderPrimaryAction}
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
