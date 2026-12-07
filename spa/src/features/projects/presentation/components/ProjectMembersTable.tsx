import * as React from "react"
import { Loader2Icon, Trash2Icon } from "lucide-react"
import { m } from "@/paraglide/messages"
import {
  AvatarFallback,
  Badge,
  Button,
  FormattedDateTime,
  PrimitiveAvatar,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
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

export interface ProjectMembersTableProps {
  readonly members: readonly ProjectMember[]
  readonly currentUserId: number
  readonly canEditRoles?: boolean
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

function formatRoleLabel(role: ProjectRoleValue | null): string {
  switch (role) {
    case "CREATOR":
      return m.project_settings_role_creator()
    case "ADMIN":
      return m.project_settings_role_admin()
    case "PRODUCT_OWNER":
      return m.project_settings_role_product_owner()
    case "SCRUM_MASTER":
      return m.project_settings_role_scrum_master()
    case "DEVELOPER":
      return m.project_settings_role_developer()
    case "EDITOR":
      return m.project_settings_role_editor()
    case "MEMBER":
      return m.project_settings_role_member()
    case "VIEWER":
      return m.project_settings_role_viewer()
    default:
      return m.project_settings_role_unknown()
  }
}

function getMemberName(member: ProjectMember): string {
  return member.member.username || member.member.email
}

export function ProjectMembersTable({
  members,
  currentUserId,
  canEditRoles = true,
  canRemoveMembers,
  onRoleChange,
  onRequestRemoveMember,
}: ProjectMembersTableProps) {
  const [updatingIds, setUpdatingIds] = React.useState<ReadonlySet<number>>(
    () => new Set()
  )
  const [updateError, setUpdateError] = React.useState(false)
  const [updateSuccess, setUpdateSuccess] = React.useState(false)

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
      <div className="rounded-lg border py-12 text-center text-muted-foreground">
        {m.project_settings_members_empty()}
      </div>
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

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{m.project_settings_members_col_member()}</TableHead>
            <TableHead>{m.project_settings_members_col_email()}</TableHead>
            <TableHead>{m.project_settings_members_col_role()}</TableHead>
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
              canEditRoles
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

            return (
              <TableRow key={member.id}>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <PrimitiveAvatar className="size-8">
                      <AvatarFallback>
                        {name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </PrimitiveAvatar>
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
                      {formatRoleLabel(member.role)}
                    </span>
                  ) : !canEditRole ? (
                    <Badge variant="secondary">
                      {formatRoleLabel(member.role)}
                    </Badge>
                  ) : (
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
                          {formatRoleLabel(member.role)}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {PROJECT_ASSIGNABLE_ROLES.map((role) => (
                          <SelectItem key={role} value={role}>
                            {formatRoleLabel(role)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
