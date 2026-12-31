import {
  Controller,
  type Control,
  type FieldErrors,
  type UseFormRegister,
} from "react-hook-form"
import { m } from "@/paraglide/messages"
import {
  DateTimeLocalInput,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui"
import {
  NO_RESOLUTION_VALUE,
  type UpdateIssueFormData,
} from "../../../application/validation/update-issue.schema"
import type {
  IssuePriority,
  IssueResolution,
  IssueStatus,
  IssueType,
} from "../../../domain/models/issue"
import { IssuePriorityBadge } from "../IssuePriorityBadge"
import { IssueTimeProgressBar } from "./IssueTimeProgressBar"

const PRIORITIES: readonly IssuePriority[] = [
  "low",
  "medium",
  "high",
  "critical",
]

export interface IssuePropertiesFieldsProps {
  readonly control: Control<UpdateIssueFormData>
  readonly register: UseFormRegister<UpdateIssueFormData>
  readonly errors: FieldErrors<UpdateIssueFormData>
  readonly statuses: readonly IssueStatus[]
  readonly types: readonly IssueType[]
  readonly resolutions: readonly IssueResolution[]
  readonly previewLoggedMinutes: number | null
  readonly previewEstimatedMinutes: number | null
  readonly isDisabled: boolean
}

export function IssuePropertiesFields({
  control,
  register,
  errors,
  statuses,
  types,
  resolutions,
  previewLoggedMinutes,
  previewEstimatedMinutes,
  isDisabled,
}: IssuePropertiesFieldsProps) {
  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor="issue-prop-status">
          {m.issue_detail_status_label()}
        </Label>
        <Controller
          control={control}
          name="statusId"
          render={({ field }) => {
            const selected = statuses.find(
              (entry) => String(entry.id) === field.value
            )
            return (
              <Select<string>
                value={field.value || null}
                onValueChange={(val) => field.onChange(val ?? "")}
                disabled={isDisabled}
              >
                <SelectTrigger id="issue-prop-status" className="h-9 w-full">
                  <SelectValue>
                    {selected?.value ?? m.issue_create_status_placeholder()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {statuses.map((status) => (
                    <SelectItem key={status.id} value={String(status.id)}>
                      {status.value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )
          }}
        />
        {errors.statusId && (
          <p role="alert" className="text-sm text-destructive">
            {errors.statusId.message}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="issue-prop-type">{m.issue_detail_type_label()}</Label>
        <Controller
          control={control}
          name="typeId"
          render={({ field }) => {
            const selected = types.find(
              (entry) => String(entry.id) === field.value
            )
            return (
              <Select<string>
                value={field.value || null}
                onValueChange={(val) => field.onChange(val ?? "")}
                disabled={isDisabled}
              >
                <SelectTrigger id="issue-prop-type" className="h-9 w-full">
                  <SelectValue>
                    {selected?.value ?? m.issue_create_type_placeholder()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {types.map((type) => (
                    <SelectItem key={type.id} value={String(type.id)}>
                      {type.value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )
          }}
        />
        {errors.typeId && (
          <p role="alert" className="text-sm text-destructive">
            {errors.typeId.message}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="issue-prop-priority">
          {m.issue_detail_priority_label()}
        </Label>
        <Controller
          control={control}
          name="priority"
          render={({ field }) => (
            <Select<IssuePriority>
              value={field.value}
              onValueChange={(val) => {
                if (val) {
                  field.onChange(val)
                }
              }}
              disabled={isDisabled}
            >
              <SelectTrigger id="issue-prop-priority" className="h-9 w-full">
                <SelectValue>
                  <IssuePriorityBadge
                    priority={field.value}
                    iconSize={14}
                    className="gap-2"
                  />
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {PRIORITIES.map((priority) => (
                  <SelectItem key={priority} value={priority}>
                    <IssuePriorityBadge
                      priority={priority}
                      iconSize={14}
                      className="gap-2"
                    />
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />
        {errors.priority && (
          <p role="alert" className="text-sm text-destructive">
            {errors.priority.message}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="issue-prop-resolution">
          {m.issue_detail_resolution_label()}
        </Label>
        <Controller
          control={control}
          name="resolutionId"
          render={({ field }) => {
            const selected = resolutions.find(
              (entry) => String(entry.id) === field.value
            )
            return (
              <Select<string>
                value={field.value || NO_RESOLUTION_VALUE}
                onValueChange={(val) =>
                  field.onChange(val ?? NO_RESOLUTION_VALUE)
                }
                disabled={isDisabled}
              >
                <SelectTrigger
                  id="issue-prop-resolution"
                  className="h-9 w-full"
                >
                  <SelectValue>
                    {selected?.value ?? m.issue_detail_resolution_none()}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_RESOLUTION_VALUE}>
                    {m.issue_detail_resolution_none()}
                  </SelectItem>
                  {resolutions.map((resolution) => (
                    <SelectItem
                      key={resolution.id}
                      value={String(resolution.id)}
                    >
                      {resolution.value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )
          }}
        />
        {errors.resolutionId && (
          <p role="alert" className="text-sm text-destructive">
            {errors.resolutionId.message}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="issue-prop-start-date">
          {m.issue_detail_start_date_label()}
        </Label>
        <DateTimeLocalInput
          id="issue-prop-start-date"
          disabled={isDisabled}
          aria-invalid={Boolean(errors.startDate)}
          {...register("startDate")}
        />
        {errors.startDate && (
          <p role="alert" className="text-sm text-destructive">
            {errors.startDate.message}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="issue-prop-end-date">
          {m.issue_detail_end_date_label()}
        </Label>
        <DateTimeLocalInput
          id="issue-prop-end-date"
          disabled={isDisabled}
          aria-invalid={Boolean(errors.endDate)}
          {...register("endDate")}
        />
        {errors.endDate && (
          <p role="alert" className="text-sm text-destructive">
            {errors.endDate.message}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="issue-prop-estimated">
          {m.issue_detail_estimated_label()}
        </Label>
        <Input
          id="issue-prop-estimated"
          placeholder="2h 30m"
          autoComplete="off"
          disabled={isDisabled}
          aria-invalid={Boolean(errors.estimated)}
          {...register("estimated")}
        />
        {errors.estimated && (
          <p role="alert" className="text-sm text-destructive">
            {errors.estimated.message}
          </p>
        )}
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="issue-prop-logged">
          {m.issue_detail_logged_time_label()}
        </Label>
        <Input
          id="issue-prop-logged"
          placeholder="1h 15m"
          autoComplete="off"
          disabled={isDisabled}
          aria-invalid={Boolean(errors.loggedTime)}
          {...register("loggedTime")}
        />
        {errors.loggedTime && (
          <p role="alert" className="text-sm text-destructive">
            {errors.loggedTime.message}
          </p>
        )}
        <IssueTimeProgressBar
          loggedMinutes={previewLoggedMinutes}
          estimatedMinutes={previewEstimatedMinutes}
        />
        <p className="text-xs text-muted-foreground">
          {m.issue_detail_time_format_hint()}
        </p>
      </div>
    </>
  )
}
