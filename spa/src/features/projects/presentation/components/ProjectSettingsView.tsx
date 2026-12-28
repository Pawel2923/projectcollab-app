import * as React from "react"
import { useNavigate } from "@tanstack/react-router"
import { CheckCircle2Icon, Trash2Icon, UserPlusIcon, XIcon } from "lucide-react"
import { getUserDisplayName, useUserContext } from "@/features/authentication"
import {
  canManageOrganization,
  useOrganizationMembersQuery,
} from "@/features/organizations"
import { m } from "@/paraglide/messages"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/shared/ui"
import type {
  ProjectAssignableRole,
  ProjectMember,
} from "../../domain/models/project"
import {
  canArchiveProject,
  canInviteProjectMembers,
  canManageProject,
  canManageProjectImage,
  canManageProjectMemberRoles,
} from "../../domain/services/project-permissions"
import { ArchiveProjectDialog } from "./ArchiveProjectDialog"
import { InviteProjectMemberDialog } from "./InviteProjectMemberDialog"
import { ProjectDetailErrorState } from "./ProjectDetailErrorState"
import { ProjectImageSettingsCard } from "./ProjectImageSettingsCard"
import { ProjectMembersTable } from "./ProjectMembersTable"
import { RemoveProjectMemberDialog } from "./RemoveProjectMemberDialog"
import {
  useProjectMembersQuery,
  useProjectMembersRealtimeSync,
  useProjectQuery,
  useUpdateProjectMemberRoleMutation,
} from "../hooks/use-projects"
import { UpdateProjectNameForm } from "./UpdateProjectNameForm"

export interface ProjectSettingsViewProps {
  readonly organizationId: number
  readonly projectId: number
}

export function ProjectSettingsView({
  organizationId,
  projectId,
}: ProjectSettingsViewProps) {
  const userContext = useUserContext()
  const currentUser = userContext?.user
  const navigate = useNavigate()
  const projectQuery = useProjectQuery(projectId)
  const projectMembersQuery = useProjectMembersQuery(projectId)
  const organizationMembersQuery = useOrganizationMembersQuery(organizationId)
  const updateRoleMutation = useUpdateProjectMemberRoleMutation()
  const [archiveDialogOpen, setArchiveDialogOpen] = React.useState(false)
  const [inviteDialogOpen, setInviteDialogOpen] = React.useState(false)
  const [inviteSuccessMessage, setInviteSuccessMessage] = React.useState<
    string | null
  >(null)
  const [memberToRemove, setMemberToRemove] =
    React.useState<ProjectMember | null>(null)

  const projectMembers = projectMembersQuery.data ?? []
  const projectRolePermission = canManageProject({
    projectMembers,
    currentUserId: currentUser?.id,
    currentUserRoles: currentUser?.roles,
  })
  const organizationMembers = organizationMembersQuery.data ?? []
  const isOrgManager = canManageOrganization(organizationMembers, currentUser)
  const canManage = canManageProject({
    projectMembers,
    currentUserId: currentUser?.id,
    currentUserRoles: currentUser?.roles,
    canManageOrganization: isOrgManager,
  })
  const canArchive = canArchiveProject({
    projectMembers,
    currentUserId: currentUser?.id,
    currentUserRoles: currentUser?.roles,
    canManageOrganization: isOrgManager,
  })
  const canManageImage = canManageProjectImage({
    projectMembers,
    currentUserId: currentUser?.id,
    currentUserRoles: currentUser?.roles,
    canManageOrganization: isOrgManager,
  })
  const canEditMemberRoles = canManageProjectMemberRoles({
    projectMembers,
    currentUserId: currentUser?.id,
    currentUserRoles: currentUser?.roles,
    canManageOrganization: isOrgManager,
  })
  const canInviteMembers = canInviteProjectMembers({
    projectMembers,
    currentUserId: currentUser?.id,
    currentUserRoles: currentUser?.roles,
    canManageOrganization: isOrgManager,
  })
  const isAccessResolved =
    projectMembersQuery.isSuccess &&
    currentUser !== undefined &&
    (organizationMembersQuery.isSuccess || projectRolePermission)

  useProjectMembersRealtimeSync(projectId, isAccessResolved && canManage)

  React.useEffect(() => {
    if (isAccessResolved && !canManage) {
      void navigate({
        to: "/organizations/$organizationId/projects/$projectId/summary",
        params: {
          organizationId: String(organizationId),
          projectId: String(projectId),
        },
        replace: true,
      })
    }
  }, [canManage, isAccessResolved, navigate, organizationId, projectId])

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

  if (projectMembersQuery.isError) {
    return (
      <ProjectDetailErrorState
        organizationId={organizationId}
        kind={projectMembersQuery.error.kind}
        onRetry={() => void projectMembersQuery.refetch()}
        isRetrying={projectMembersQuery.isFetching}
      />
    )
  }

  if (projectQuery.isLoading || projectMembersQuery.isLoading) {
    return (
      <div
        className="m-4 h-56 animate-pulse rounded-xl border bg-card/60"
        aria-busy="true"
      />
    )
  }

  if (
    organizationMembersQuery.isError &&
    !projectRolePermission &&
    !organizationMembersQuery.isSuccess
  ) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4 md:p-6">
        <p role="alert" className="text-sm text-destructive">
          {m.project_settings_members_load_error()}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void organizationMembersQuery.refetch()}
          disabled={organizationMembersQuery.isFetching}
        >
          {m.projects_retry_button()}
        </Button>
      </div>
    )
  }

  if (!isAccessResolved) {
    return (
      <div
        className="m-4 h-56 animate-pulse rounded-xl border bg-card/60"
        aria-busy="true"
      />
    )
  }

  if (!canManage || !projectQuery.data || !currentUser) {
    return null
  }

  const handleRoleChange = async (
    memberId: number,
    role: ProjectAssignableRole
  ) => {
    const result = await updateRoleMutation.mutateAsync({
      memberId,
      projectId,
      role,
    })
    if (!result.ok) {
      throw result.error
    }
  }

  return (
    <>
      <div className="mx-auto w-full max-w-screen-2xl space-y-6 p-4 md:p-6">
        <PageHeader
          title={m.project_settings_title()}
          description={m.project_settings_description()}
        />

        <Tabs defaultValue="general" className="w-full">
          <TabsList>
            <TabsTrigger value="general">
              {m.project_settings_tab_general()}
            </TabsTrigger>
            <TabsTrigger value="members">
              {m.project_settings_tab_members()}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="general" className="mt-6 space-y-8">
            <UpdateProjectNameForm
              organizationId={organizationId}
              project={projectQuery.data}
            />

            {canManageImage && (
              <ProjectImageSettingsCard
                organizationId={organizationId}
                projectId={projectId}
                projectName={projectQuery.data.name}
                imageUrl={projectQuery.data.imageUrl}
              />
            )}

            {canArchive && !projectQuery.data.isArchived && (
              <Card className="border-destructive/40">
                <CardHeader>
                  <CardTitle className="text-xl text-destructive">
                    {m.project_settings_danger_title()}
                  </CardTitle>
                  <CardDescription>
                    {m.project_settings_danger_description()}
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    type="button"
                    variant="destructive"
                    onClick={() => setArchiveDialogOpen(true)}
                  >
                    <Trash2Icon className="size-4" aria-hidden="true" />
                    <span>{m.project_settings_archive_button()}</span>
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="members" className="mt-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold">
                  {m.project_settings_members_title()}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {m.project_settings_members_description()}
                </p>
              </div>
              {canInviteMembers && (
                <Button type="button" onClick={() => setInviteDialogOpen(true)}>
                  <UserPlusIcon className="size-4" aria-hidden="true" />
                  <span>{m.project_settings_invite_member_button()}</span>
                </Button>
              )}
            </div>
            {inviteSuccessMessage && (
              <div
                role="status"
                className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2Icon
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{inviteSuccessMessage}</span>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => setInviteSuccessMessage(null)}
                  aria-label={m.common_close()}
                >
                  <XIcon className="size-3.5" />
                </Button>
              </div>
            )}
            <ProjectMembersTable
              members={projectMembers}
              currentUserId={currentUser.id}
              canEditRoles={canEditMemberRoles}
              canChangeProductOwner={isOrgManager}
              canRemoveMembers={canManage}
              onRoleChange={handleRoleChange}
              onRequestRemoveMember={setMemberToRemove}
            />
          </TabsContent>
        </Tabs>
      </div>

      <ArchiveProjectDialog
        organizationId={organizationId}
        projectId={projectId}
        open={archiveDialogOpen}
        onOpenChange={setArchiveDialogOpen}
        onArchived={() => {
          void navigate({
            to: "/organizations/$organizationId/projects",
            params: { organizationId: String(organizationId) },
            replace: true,
          })
        }}
      />
      <RemoveProjectMemberDialog
        organizationId={organizationId}
        projectId={projectId}
        member={memberToRemove}
        onOpenChange={(open) => {
          if (!open) {
            setMemberToRemove(null)
          }
        }}
      />
      <InviteProjectMemberDialog
        open={inviteDialogOpen}
        onOpenChange={setInviteDialogOpen}
        organizationId={organizationId}
        projectId={projectId}
        existingMembers={projectMembers}
        organizationMembers={organizationMembers}
        isLoadingCandidates={organizationMembersQuery.isLoading}
        candidatesError={organizationMembersQuery.isError}
        onRetryCandidates={() => void organizationMembersQuery.refetch()}
        onInvited={(invited) => {
          setInviteSuccessMessage(
            m.project_invite_success({
              member: getUserDisplayName(invited.member),
            })
          )
        }}
      />
    </>
  )
}
