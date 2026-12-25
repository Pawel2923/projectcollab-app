import * as React from "react"
import { UsersIcon } from "lucide-react"
import { Controller, type Control, type FieldErrors } from "react-hook-form"
import {
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import type { ProjectMember } from "@/features/projects"
import { m } from "@/paraglide/messages"
import {
  AppAvatar,
  Button,
  Checkbox,
  Label,
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/shared/ui"
import type { UpdateIssueFormData } from "../../../application/validation/update-issue.schema"

function getMemberUserIri(userId: number): string {
  return `/core-api/users/${userId}`
}

export interface IssueAssigneesFieldProps {
  readonly control: Control<UpdateIssueFormData>
  readonly errors: FieldErrors<UpdateIssueFormData>
  readonly projectMembers: readonly ProjectMember[]
  readonly canEdit: boolean
  readonly isDisabled: boolean
}

export function IssueAssigneesField({
  control,
  errors,
  projectMembers,
  canEdit,
  isDisabled,
}: IssueAssigneesFieldProps) {
  const activeMembers = React.useMemo(
    () => projectMembers.filter((member) => !member.isBlocked),
    [projectMembers]
  )

  return (
    <div className="grid gap-1.5">
      <Label>{m.issue_detail_assignees_label()}</Label>
      <Controller
        control={control}
        name="assigneeIris"
        render={({ field }) => {
          const selectedSet = new Set(field.value)
          const selectedUsers = activeMembers.filter((member) =>
            selectedSet.has(getMemberUserIri(member.member.id))
          )

          const toggleAssignee = (iri: string) => {
            if (selectedSet.has(iri)) {
              field.onChange(field.value.filter((item) => item !== iri))
            } else {
              field.onChange([...field.value, iri])
            }
          }

          return (
            <div className="space-y-2">
              {canEdit && (
                <Popover>
                  <PopoverTrigger
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full justify-start gap-2"
                        disabled={isDisabled}
                      />
                    }
                  >
                    <UsersIcon className="size-4" aria-hidden="true" />
                    <span>{m.issue_detail_assignees_select()}</span>
                  </PopoverTrigger>
                  <PopoverContent className="w-72 p-2">
                    {activeMembers.length === 0 ? (
                      <p className="p-2 text-sm text-muted-foreground">
                        {m.issue_detail_assignees_no_members()}
                      </p>
                    ) : (
                      <ul className="max-h-60 space-y-1 overflow-y-auto">
                        {activeMembers.map((member) => {
                          const memberIri = getMemberUserIri(member.member.id)
                          const displayName = getUserDisplayName(member.member)
                          const checked = selectedSet.has(memberIri)
                          return (
                            <li key={memberIri}>
                              <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                                <Checkbox
                                  checked={checked}
                                  onCheckedChange={() =>
                                    toggleAssignee(memberIri)
                                  }
                                />
                                <AppAvatar
                                  initials={generateUserInitials(member.member)}
                                  src={member.member.imageUrl ?? null}
                                  size="small"
                                  ariaLabel={displayName}
                                />
                                <span className="truncate">{displayName}</span>
                              </label>
                            </li>
                          )
                        })}
                      </ul>
                    )}
                  </PopoverContent>
                </Popover>
              )}

              {selectedUsers.length > 0 ? (
                <div className="flex flex-wrap gap-2 rounded-lg border border-dashed border-border p-2.5">
                  {selectedUsers.map((member) => {
                    const displayName = getUserDisplayName(member.member)
                    return (
                      <span
                        key={member.member.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium"
                      >
                        <AppAvatar
                          initials={generateUserInitials(member.member)}
                          src={member.member.imageUrl ?? null}
                          size="small"
                          ariaLabel={displayName}
                        />
                        <span>{displayName}</span>
                      </span>
                    )
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  {m.issue_detail_assignees_empty()}
                </p>
              )}
            </div>
          )
        }}
      />
      {errors.assigneeIris && (
        <p role="alert" className="text-sm text-destructive">
          {errors.assigneeIris.message}
        </p>
      )}
    </div>
  )
}
