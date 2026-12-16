import { Controller, type Control, type FieldErrors } from "react-hook-form"
import { m } from "@/paraglide/messages"
import { Label } from "@/shared/ui"
import type { UpdateIssueFormData } from "../../../application/validation/update-issue.schema"
import type { IssueDetail } from "../../../domain/models/issue"
import { IssueSelector } from "../IssueSelector"

export interface IssueLinkingFieldsProps {
  readonly organizationId?: number
  readonly projectId: number
  readonly issue: IssueDetail
  readonly control: Control<UpdateIssueFormData>
  readonly errors: FieldErrors<UpdateIssueFormData>
  readonly isDisabled: boolean
}

export function IssueLinkingFields({
  organizationId,
  projectId,
  issue,
  control,
  errors,
  isDisabled,
}: IssueLinkingFieldsProps) {
  const parentInitialOptions = issue.parentIssue ? [issue.parentIssue] : []

  return (
    <div className="grid gap-4 border-t pt-5 sm:grid-cols-2">
      <div className="grid gap-1.5">
        <Label htmlFor="issue-detail-parent">
          {m.issue_linking_parent_label()}
        </Label>
        <Controller
          control={control}
          name="parentIssueIri"
          render={({ field }) => (
            <IssueSelector
              id="issue-detail-parent"
              organizationId={organizationId}
              projectId={projectId}
              value={field.value}
              onChange={(next) =>
                field.onChange(typeof next === "string" ? next : "")
              }
              placeholder={m.issue_linking_parent_placeholder()}
              excludeIssueId={issue.id}
              initialOptions={parentInitialOptions}
              disabled={isDisabled}
              ariaLabel={m.issue_linking_parent_label()}
            />
          )}
        />
        {errors.parentIssueIri && (
          <p role="alert" className="text-sm text-destructive">
            {errors.parentIssueIri.message}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="issue-detail-related">
          {m.issue_linking_related_label()}
        </Label>
        <Controller
          control={control}
          name="relatedIssueIris"
          render={({ field }) => (
            <IssueSelector
              id="issue-detail-related"
              organizationId={organizationId}
              projectId={projectId}
              value={field.value}
              onChange={(next) =>
                field.onChange(Array.isArray(next) ? next : [])
              }
              multiple
              placeholder={m.issue_linking_related_placeholder()}
              excludeIssueId={issue.id}
              initialOptions={issue.relatedIssues}
              disabled={isDisabled}
              ariaLabel={m.issue_linking_related_label()}
            />
          )}
        />
        {errors.relatedIssueIris && (
          <p role="alert" className="text-sm text-destructive">
            {errors.relatedIssueIris.message}
          </p>
        )}
      </div>
    </div>
  )
}
