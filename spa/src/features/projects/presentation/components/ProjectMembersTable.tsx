import * as React from "react"
import { Loader2Icon, Trash2Icon } from "lucide-react"
import { generateUserInitials } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import {
  AppAvatar,
  Badge,
  Button,
  FormattedDateTime,
  RolePermissionsOverviewTip,
  RolePermissionsTip,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  StaticCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui"
import {
  PROJECT_ASSIGNABLE_ROLES,
  type ProjectAssignableRole,
  type ProjectMember,
  type ProjectRoleValue,
} from "../../domain/models/project"
import {
  canChangeProjectMemberRole,
  canRemoveProjectMember,
} from "../../domain/services/project-permissions"
import { formatProjectRoleLabel } from "../project-role-labels"
import {
  getProjectRoleTip,
  getProjectRoleTipsOverview,
} from "../project-role-tips"

export interface ProjectMembersTableProps {
  readonly members: readonly ProjectMember[]
  readonly currentUserId: number
  readonly canEditRoles?: boolean
  readonly canChangeProductOwner?: boolean
  readonly canRemoveMembers: boolean
  readonly onRoleChange: (
    memberId: number,
    role: ProjectAssignableRole
  ) => Promise<void>
  readonly onRequestRemoveMember: (member: ProjectMember) => void
}

function isAssignableProjectRole(
  role: ProjectRoleValue | null
): role is ProjectAssignableRole {
  return PROJECT_ASSIGNABLE_ROLES.some((candidate) => candidate === role)
}

function getMemberName(member: ProjectMember): string {
  return member.member.username || member.member.email
}

export function ProjectMembersTable({
  members,
  currentUserId,
  canEditRoles = true,
  canChangeProductOwner = true,
  canRemoveMembers,
  onRoleChange,
  onRequestRemoveMember,
}: ProjectMembersTableProps) {
  const [updatingIds, setUpdatingIds] = React.useState<ReadonlySet<number>>(
    () => new Set()
  )
  const [updateError, setUpdateError] = React.useState(false)
  const [updateSuccess, setUpdateSuccess] = React.useState(false)
  const roleTipsOverview = getProjectRoleTipsOverview()

  const handleRoleChange = async (
    memberId: number,
    role: ProjectAssignableRole
  ) => {
    setUpdateError(false)
    setUpdateSuccess(false)
    setUpdatingIds((current) => new Set(current).add(memberId))
    try {
      await onRoleChange(memberId, role)
      setUpdateSuccess(true)
    } catch {
      setUpdateError(true)
    } finally {
      setUpdatingIds((current) => {
        const next = new Set(current)
        next.delete(memberId)
        return next
      })
    }
  }

  if (members.length === 0) {
    return (
      <StaticCard className="py-12 text-center text-muted-foreground">
        {m.project_settings_members_empty()}
      </StaticCard>
    )
  }

  return (
    <div className="space-y-4">
      {updateError && (
        <div
          role="alert"
          className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
        >
          {m.project_settings_role_update_error()}
        </div>
      )}
      {updateSuccess && (
        <div
          role="status"
          className="rounded-md bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400"
        >
          {m.project_settings_role_update_success()}
        </div>
      )}

      <Table containerClassName="rounded-xl bg-card text-card-foreground">
        <TableHeader>
          <TableRow>
            <TableHead>{m.project_settings_members_col_member()}</TableHead>
            <TableHead>{m.project_settings_members_col_email()}</TableHead>
            <TableHead>
              <div className="flex items-center gap-1">
                <span>{m.project_settings_members_col_role()}</span>
                <RolePermissionsOverviewTip
                  title={m.project_settings_role_tips_overview_title()}
                  description={m.project_settings_role_tips_overview_description()}
                  inheritedHeading={m.role_tips_inherited_heading()}
                  triggerAriaLabel={m.project_settings_role_tips_overview_aria_label()}
                  roles={roleTipsOverview}
                />
              </div>
            </TableHead>
            <TableHead>{m.project_settings_members_col_joined()}</TableHead>
            {canRemoveMembers && <TableHead className="w-12" />}
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((member) => {
            const name = getMemberName(member)
            const isCurrentUser = member.member.id === currentUserId
            const canEditRole = canChangeProjectMemberRole(
              member,
              currentUserId,
              canEditRoles,
              canChangeProductOwner
            )
            const canRemove = canRemoveProjectMember(
              member,
              currentUserId,
              canRemoveMembers
            )
            const isUpdating = updatingIds.has(member.id)
            const assignableRole = isAssignableProjectRole(member.role)
              ? member.role
              : null
            const roleTip = getProjectRoleTip(member.role)

            return (
              <TableRow key={member.id}>
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <AppAvatar
                      initials={generateUserInitials(member.member)}
                      src={member.member.imageUrl ?? null}
                      size="medium"
                      ariaLabel={name}
                    />
                    <span>
                      {name}
                      {isCurrentUser && (
                        <span className="ml-1 text-muted-foreground">
                          {m.project_settings_members_current_user()}
                        </span>
                      )}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {member.member.email}
                </TableCell>
                <TableCell>
                  {isUpdating ? (
                    <span className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Loader2Icon
                        className="size-4 animate-spin"
                        aria-hidden="true"
                      />
                      {formatProjectRoleLabel(member.role)}
                    </span>
                  ) : !canEditRole ? (
                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary">
                        {formatProjectRoleLabel(member.role)}
                      </Badge>
                      {roleTip && (
                        <RolePermissionsTip
                          tip={roleTip}
                          heading={m.role_tips_permissions_heading({
                            role: roleTip.label,
                          })}
                          inheritedHeading={m.role_tips_inherited_heading()}
                          triggerAriaLabel={m.role_tips_info_aria_label({
                            role: roleTip.label,
                          })}
                        />
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Select<ProjectAssignableRole>
                        value={assignableRole}
                        onValueChange={(role) => {
                          if (role && role !== member.role) {
                            void handleRoleChange(member.id, role)
                          }
                        }}
                        disabled={isUpdating}
                      >
                        <SelectTrigger
                          aria-label={`${m.project_settings_members_col_role()}: ${name}`}
                          className="w-48"
                        >
                          <SelectValue>
                            {formatProjectRoleLabel(member.role)}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {PROJECT_ASSIGNABLE_ROLES.map((role) => (
                            <SelectItem key={role} value={role}>
                              {formatProjectRoleLabel(role)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      {roleTip && (
                        <RolePermissionsTip
                          tip={roleTip}
                          heading={m.role_tips_permissions_heading({
                            role: roleTip.label,
                          })}
                          inheritedHeading={m.role_tips_inherited_heading()}
                          triggerAriaLabel={m.role_tips_info_aria_label({
                            role: roleTip.label,
                          })}
                        />
                      )}
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <FormattedDateTime
                    value={member.joinedAt}
                    preset="dateTime"
                  />
                </TableCell>
                {canRemoveMembers && (
                  <TableCell>
                    {canRemove && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`${m.project_settings_remove_member()} ${name}`}
                        onClick={() => onRequestRemoveMember(member)}
                        disabled={isUpdating}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2Icon className="size-4" aria-hidden="true" />
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}
