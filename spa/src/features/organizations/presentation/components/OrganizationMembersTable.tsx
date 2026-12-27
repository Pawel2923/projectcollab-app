import * as React from "react"
import { Loader2, Trash2 } from "lucide-react"
import { generateUserInitials } from "@/features/authentication"
import { m } from "@/paraglide/messages"
import {
  AppAvatar,
  Badge,
  Button,
  Checkbox,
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
import type {
  OrganizationMember,
  OrganizationRoleValue,
} from "../../domain/models/organization"
import {
  canChangeOrganizationMemberRole,
  canRemoveOrganizationMember,
  getAssignableOrganizationRoles,
  getSelectableOrganizationMembers,
} from "../../domain/services/organization-permissions"
import {
  getOrganizationRoleTip,
  getOrganizationRoleTipsOverview,
} from "../organization-role-tips"

export interface OrganizationMembersTableProps {
  readonly members: readonly OrganizationMember[]
  readonly currentUserId?: number
  readonly readOnly?: boolean
  readonly onRoleChange?: (
    memberId: number,
    newRole: OrganizationRoleValue
  ) => Promise<void>
  readonly onBulkRoleChange?: (
    memberIds: readonly number[],
    newRole: OrganizationRoleValue
  ) => Promise<void>
  readonly onRequestRemoveMember?: (member: OrganizationMember) => void
}

function formatRoleLabel(role: OrganizationRoleValue | null): string {
  switch (role) {
    case "CREATOR":
      return m.org_members_role_creator()
    case "ADMIN":
      return m.org_members_role_admin()
    case "MEMBER":
    default:
      return m.org_members_role_member()
  }
}

function formatSelectedCount(count: number): string {
  if (count === 1) {
    return m.org_members_bulk_selected_one()
  }
  return m.org_members_bulk_selected_other({ count: String(count) })
}

export function OrganizationMembersTable({
  members,
  currentUserId,
  readOnly = false,
  onRoleChange,
  onBulkRoleChange,
  onRequestRemoveMember,
}: OrganizationMembersTableProps) {
  const [selectedIds, setSelectedIds] = React.useState<ReadonlySet<number>>(
    () => new Set()
  )
  const [updatingIds, setUpdatingIds] = React.useState<ReadonlySet<number>>(
    () => new Set()
  )
  const [bulkRole, setBulkRole] = React.useState<OrganizationRoleValue | null>(
    null
  )

  const assignableRoles = getAssignableOrganizationRoles()
  const roleTipsOverview = getOrganizationRoleTipsOverview()
  const bulkRoleTip = bulkRole ? getOrganizationRoleTip(bulkRole) : null
  const selectableMembers = React.useMemo(
    () =>
      readOnly ? [] : getSelectableOrganizationMembers(members, currentUserId),
    [currentUserId, members, readOnly]
  )

  // Derive active selections against current selectable members without an effect
  const effectiveSelectedIds = React.useMemo(() => {
    const validIds = new Set(selectableMembers.map((entry) => entry.id))
    const next = new Set<number>()
    for (const id of selectedIds) {
      if (validIds.has(id)) {
        next.add(id)
      }
    }
    return next
  }, [selectableMembers, selectedIds])

  const allSelectableSelected =
    selectableMembers.length > 0 &&
    selectableMembers.every((entry) => effectiveSelectedIds.has(entry.id))

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(selectableMembers.map((entry) => entry.id)))
    } else {
      setSelectedIds(new Set())
    }
  }

  const handleSelectMember = (memberId: number, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (checked) {
        next.add(memberId)
      } else {
        next.delete(memberId)
      }
      return next
    })
  }

  const handleSingleRoleChange = async (
    memberId: number,
    newRole: OrganizationRoleValue
  ) => {
    if (readOnly || !onRoleChange) {
      return
    }
    setUpdatingIds((prev) => new Set(prev).add(memberId))
    try {
      await onRoleChange(memberId, newRole)
    } finally {
      setUpdatingIds((prev) => {
        const next = new Set(prev)
        next.delete(memberId)
        return next
      })
    }
  }

  const handleBulkUpdate = async () => {
    if (
      readOnly ||
      !onBulkRoleChange ||
      !bulkRole ||
      effectiveSelectedIds.size === 0
    ) {
      return
    }

    const memberIds = Array.from(effectiveSelectedIds)
    setUpdatingIds((prev) => new Set([...prev, ...memberIds]))
    try {
      await onBulkRoleChange(memberIds, bulkRole)
      setSelectedIds(new Set())
      setBulkRole(null)
    } finally {
      setUpdatingIds((prev) => {
        const next = new Set(prev)
        for (const id of memberIds) {
          next.delete(id)
        }
        return next
      })
    }
  }

  if (members.length === 0) {
    return (
      <StaticCard className="py-12 text-center text-muted-foreground">
        <p>{m.org_members_empty()}</p>
      </StaticCard>
    )
  }

  return (
    <div className="space-y-4">
      {!readOnly && effectiveSelectedIds.size > 0 && (
        <div
          role="region"
          aria-label={formatSelectedCount(effectiveSelectedIds.size)}
          className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card p-3 text-card-foreground"
        >
          <span className="text-sm font-medium">
            {formatSelectedCount(effectiveSelectedIds.size)}
          </span>
          <Select<OrganizationRoleValue>
            value={bulkRole}
            onValueChange={(value) => setBulkRole(value)}
          >
            <SelectTrigger
              aria-label={m.org_members_bulk_role_aria_label()}
              className="w-40"
            >
              <SelectValue>
                {bulkRole
                  ? formatRoleLabel(bulkRole)
                  : m.org_members_bulk_role_placeholder()}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {assignableRoles.map((roleOption) => (
                <SelectItem key={roleOption} value={roleOption}>
                  {formatRoleLabel(roleOption)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {bulkRoleTip && (
            <RolePermissionsTip
              tip={bulkRoleTip}
              heading={m.role_tips_permissions_heading({
                role: bulkRoleTip.label,
              })}
              inheritedHeading={m.role_tips_inherited_heading()}
              triggerAriaLabel={m.role_tips_info_aria_label({
                role: bulkRoleTip.label,
              })}
              side="bottom"
            />
          )}
          <Button
            type="button"
            size="sm"
            onClick={() => void handleBulkUpdate()}
            disabled={!bulkRole || updatingIds.size > 0}
          >
            {m.org_members_bulk_update_button()}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSelectedIds(new Set())
              setBulkRole(null)
            }}
          >
            {m.org_members_bulk_clear_button()}
          </Button>
        </div>
      )}

      <Table containerClassName="rounded-xl bg-card text-card-foreground">
        <TableHeader>
          <TableRow>
            {!readOnly && (
              <TableHead className="w-12">
                <Checkbox
                  checked={allSelectableSelected}
                  onCheckedChange={(checked) =>
                    handleSelectAll(Boolean(checked))
                  }
                  disabled={selectableMembers.length === 0}
                  aria-label={m.org_members_table_select_all_aria_label()}
                />
              </TableHead>
            )}
            <TableHead>{m.org_members_table_col_member()}</TableHead>
            <TableHead>{m.org_members_table_col_email()}</TableHead>
            <TableHead>
              <div className="flex items-center gap-1">
                <span>{m.org_members_table_col_role()}</span>
                <RolePermissionsOverviewTip
                  title={m.org_members_role_tips_overview_title()}
                  description={m.org_members_role_tips_overview_description()}
                  inheritedHeading={m.role_tips_inherited_heading()}
                  triggerAriaLabel={m.org_members_role_tips_overview_aria_label()}
                  roles={roleTipsOverview}
                />
              </div>
            </TableHead>
            <TableHead>{m.org_members_table_col_joined()}</TableHead>
            {!readOnly && (
              <TableHead className="w-14">
                <span className="sr-only">
                  {m.org_members_table_col_actions()}
                </span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {members.map((entry) => {
            const displayName = entry.member.username || entry.member.email
            const isCurrentUser =
              currentUserId !== undefined && entry.member.id === currentUserId
            const canEditRole =
              !readOnly && canChangeOrganizationMemberRole(entry, currentUserId)
            const canRemove =
              !readOnly && canRemoveOrganizationMember(entry, currentUserId)
            const isUpdating = updatingIds.has(entry.id)
            const initials = generateUserInitials(entry.member)
            const roleTip = getOrganizationRoleTip(entry.role)

            return (
              <TableRow
                key={entry.id}
                data-state={
                  !readOnly && effectiveSelectedIds.has(entry.id)
                    ? "selected"
                    : undefined
                }
              >
                {!readOnly && (
                  <TableCell>
                    {canEditRole ? (
                      <Checkbox
                        checked={effectiveSelectedIds.has(entry.id)}
                        onCheckedChange={(checked) =>
                          handleSelectMember(entry.id, Boolean(checked))
                        }
                        disabled={isUpdating}
                        aria-label={m.org_members_table_select_member_aria_label(
                          {
                            member: displayName,
                          }
                        )}
                      />
                    ) : null}
                  </TableCell>
                )}
                <TableCell>
                  <div className="flex items-center gap-2.5">
                    <AppAvatar
                      initials={initials}
                      src={entry.member.imageUrl ?? null}
                      size="medium"
                      ariaLabel={displayName}
                    />
                    <span className="font-medium">
                      {displayName}
                      {isCurrentUser && (
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                          {m.org_members_you_suffix()}
                        </span>
                      )}
                    </span>
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {entry.member.email}
                </TableCell>
                <TableCell>
                  {isUpdating ? (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="size-4 animate-spin" />
                      <span className="text-sm">
                        {m.org_members_role_updating()}
                      </span>
                    </div>
                  ) : !canEditRole ? (
                    <div className="flex items-center gap-1.5">
                      <Badge variant="secondary">
                        {formatRoleLabel(entry.role)}
                      </Badge>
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
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <Select<OrganizationRoleValue>
                        value={entry.role ?? "MEMBER"}
                        onValueChange={(nextRole) => {
                          if (nextRole && nextRole !== entry.role) {
                            void handleSingleRoleChange(entry.id, nextRole)
                          }
                        }}
                        disabled={isUpdating}
                      >
                        <SelectTrigger
                          aria-label={m.org_members_role_select_aria_label({
                            member: displayName,
                          })}
                          className="w-36"
                        >
                          <SelectValue>
                            {formatRoleLabel(entry.role)}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {assignableRoles.map((roleOption) => (
                            <SelectItem key={roleOption} value={roleOption}>
                              {formatRoleLabel(roleOption)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <FormattedDateTime value={entry.joinedAt} preset="dateTime" />
                </TableCell>
                {!readOnly && (
                  <TableCell>
                    {canRemove && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => onRequestRemoveMember?.(entry)}
                        disabled={isUpdating}
                        aria-label={m.org_members_remove_aria_label({
                          member: displayName,
                        })}
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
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
