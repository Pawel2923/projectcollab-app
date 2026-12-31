import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2Icon } from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { getUserDisplayName } from "@/features/authentication"
import type { ProjectMember } from "@/features/projects"
import { m } from "@/paraglide/messages"
import { mapApiPlatformViolations } from "@/shared/api"
import {
  toUtcPayloadValue,
  utcIsoToLocalDateTimeInput,
} from "@/shared/datetime"
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  FormattedDateTime,
  Input,
  Label,
  Textarea,
} from "@/shared/ui"
import {
  NO_RESOLUTION_VALUE,
  type UpdateIssueFormData,
  updateIssueSchema,
} from "../../../application/validation/update-issue.schema"
import type {
  IssueDetail,
  IssueResolution,
  IssueStatus,
  IssueType,
} from "../../../domain/models/issue"
import { formatEstimatedTime } from "../../../domain/services/estimated-time"
import { parseIssueTimeInput } from "../../../domain/services/time-progress"
import { useUpdateIssueMutation } from "../../hooks/use-issue-details"
import { IssuePriorityBadge } from "../IssuePriorityBadge"
import { IssueAssigneesField } from "./IssueAssigneesField"
import { IssueLinkingFields } from "./IssueLinkingFields"
import { IssuePropertiesFields } from "./IssuePropertiesFields"

export interface IssueDetailsFormProps {
  readonly organizationId?: number
  readonly projectId: number
  readonly issue: IssueDetail
  readonly statuses: readonly IssueStatus[]
  readonly types: readonly IssueType[]
  readonly resolutions: readonly IssueResolution[]
  readonly projectMembers: readonly ProjectMember[]
  readonly canEdit: boolean
  readonly linkingSlot?: React.ReactNode
  readonly relationsSlot?: React.ReactNode
  readonly attachmentsSlot?: React.ReactNode
  readonly sprintsSlot?: React.ReactNode
}

const ALLOWED_FIELDS = [
  "title",
  "description",
  "statusId",
  "typeId",
  "priority",
  "resolutionId",
  "startDate",
  "endDate",
  "estimated",
  "loggedTime",
  "assigneeIris",
  "parentIssueIri",
  "relatedIssueIris",
] as const

const FIELD_MAP: Readonly<Record<string, string>> = {
  status: "statusId",
  type: "typeId",
  resolution: "resolutionId",
  assignees: "assigneeIris",
  parentIssue: "parentIssueIri",
  relatedIssues: "relatedIssueIris",
}

function parseIdFromIri(iri: string | null | undefined): string {
  if (!iri) {
    return ""
  }
  const match = iri.match(/\/(\d+)(?:\/)?$/)
  return match?.[1] ?? ""
}

function toDefaultValues(issue: IssueDetail): UpdateIssueFormData {
  const resolutionId = parseIdFromIri(issue.resolutionIri)
  return {
    title: issue.title,
    description: issue.description ?? "",
    statusId:
      issue.statusId > 0
        ? String(issue.statusId)
        : parseIdFromIri(issue.statusIri),
    typeId: parseIdFromIri(issue.typeIri),
    priority: issue.priority,
    resolutionId: resolutionId || NO_RESOLUTION_VALUE,
    startDate: utcIsoToLocalDateTimeInput(issue.startDate),
    endDate: utcIsoToLocalDateTimeInput(issue.endDate),
    estimated:
      issue.estimatedMinutes !== null && issue.estimatedMinutes > 0
        ? formatEstimatedTime(issue.estimatedMinutes)
        : "",
    loggedTime:
      issue.loggedMinutes !== null && issue.loggedMinutes > 0
        ? formatEstimatedTime(issue.loggedMinutes)
        : "",
    assigneeIris: issue.assignees
      .map((assignee) => assignee.iri)
      .filter((iri) => iri.length > 0),
    parentIssueIri: issue.parentIssue?.iri ?? "",
    relatedIssueIris: issue.relatedIssues
      .map((related) => related.iri)
      .filter((iri) => iri.length > 0),
  }
}

export function IssueDetailsForm({
  organizationId,
  projectId,
  issue,
  statuses,
  types,
  resolutions,
  projectMembers,
  canEdit,
  linkingSlot,
  relationsSlot,
  attachmentsSlot,
  sprintsSlot,
}: IssueDetailsFormProps) {
  const [savedNotice, setSavedNotice] = React.useState(false)
  const updateMutation = useUpdateIssueMutation(projectId, issue.id)
  const defaultValues = React.useMemo(() => toDefaultValues(issue), [issue])
  const defaultValuesSnapshot = React.useMemo(
    () => JSON.stringify(defaultValues),
    [defaultValues]
  )
  const lastResetSnapshotRef = React.useRef(defaultValuesSnapshot)

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<UpdateIssueFormData>({
    resolver: zodResolver(updateIssueSchema),
    mode: "onSubmit",
    defaultValues,
  })

  React.useEffect(() => {
    if (defaultValuesSnapshot !== lastResetSnapshotRef.current) {
      lastResetSnapshotRef.current = defaultValuesSnapshot
      reset(defaultValues)
    }
  }, [defaultValues, defaultValuesSnapshot, reset])

  const [watchedEstimated, watchedLogged] = useWatch({
    control,
    name: ["estimated", "loggedTime"],
  })
  const previewEstimated = parseIssueTimeInput(watchedEstimated) ?? null
  const previewLogged = parseIssueTimeInput(watchedLogged) ?? null

  const statusLabel =
    statuses.find(
      (entry) => entry.id === issue.statusId || entry.iri === issue.statusIri
    )?.value ?? m.issue_detail_unknown_status()

  const typeLabel =
    types.find((entry) => entry.iri === issue.typeIri)?.value ??
    m.issue_detail_unknown_type()

  const reporterName = issue.reporter
    ? getUserDisplayName(issue.reporter)
    : m.issue_detail_unknown_user()

  const onSubmit = async (data: UpdateIssueFormData) => {
    setSavedNotice(false)
    const statusId = Number.parseInt(data.statusId, 10)
    const typeId = Number.parseInt(data.typeId, 10)
    const resolutionId =
      data.resolutionId === NO_RESOLUTION_VALUE || data.resolutionId === ""
        ? null
        : Number.parseInt(data.resolutionId, 10)

    const estimatedMinutes = parseIssueTimeInput(data.estimated)
    const loggedMinutes = parseIssueTimeInput(data.loggedTime)

    const result = await updateMutation.mutateAsync({
      issueId: issue.id,
      title: data.title,
      description: data.description.trim() === "" ? null : data.description,
      statusId,
      typeId,
      priority: data.priority,
      resolutionId,
      startDate: toUtcPayloadValue(data.startDate),
      endDate: toUtcPayloadValue(data.endDate),
      estimatedMinutes:
        estimatedMinutes === undefined ? null : estimatedMinutes,
      loggedMinutes: loggedMinutes === undefined ? null : loggedMinutes,
      assigneeIris: data.assigneeIris,
      parentIssueIri:
        data.parentIssueIri.trim() === "" ? null : data.parentIssueIri,
      relatedIssueIris: data.relatedIssueIris,
    })

    if (!result.ok) {
      if (result.error.kind === "validation") {
        const normalizedViolations = result.error.violations.map(
          (violation) => ({
            propertyPath: violation.propertyPath ?? "",
            message: violation.message,
            ...(violation.code ? { code: violation.code } : {}),
          })
        )
        const mapped = mapApiPlatformViolations(normalizedViolations, {
          allowedFields: ALLOWED_FIELDS,
          fieldMap: FIELD_MAP,
        })
        let hasFieldError = false
        for (const [field, messages] of Object.entries(mapped.fieldErrors)) {
          const message = messages?.[0]
          if (message) {
            hasFieldError = true
            setError(field as keyof UpdateIssueFormData, {
              type: "server",
              message,
            })
          }
        }
        if (!hasFieldError) {
          setError("root", {
            type: "server",
            message:
              mapped.formErrors[0] ??
              result.error.message ??
              m.issue_detail_update_error(),
          })
        }
        return
      }

      setError("root", {
        type: "server",
        message:
          result.error.kind === "forbidden"
            ? m.issue_detail_update_forbidden()
            : m.issue_detail_update_error(),
      })
      return
    }

    setSavedNotice(true)
  }

  const isDisabled = !canEdit || isSubmitting

  return (
    <Card>
      {/* Slot children (linkingSlot, relationsSlot, attachmentsSlot, sprintsSlot) render inside this form and must use type="button" triggers rather than nested <form> elements. */}
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="flex flex-col gap-6"
      >
        <CardHeader className="gap-3 border-b">
          <h1 className="flex flex-wrap items-baseline gap-2.5 text-2xl font-bold tracking-tight sm:text-3xl">
            <span className="text-lg font-medium text-muted-foreground">
              {issue.key}
            </span>
            <span className="text-foreground">{issue.title}</span>
          </h1>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary">{typeLabel}</Badge>
              <Badge variant="outline">{statusLabel}</Badge>
              <Badge variant="outline">
                <IssuePriorityBadge priority={issue.priority} iconSize={12} />
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span>
                {m.issue_detail_created_at()}:{" "}
                <FormattedDateTime value={issue.createdAt} preset="dateTime" />
              </span>
              {issue.updatedAt && (
                <span>
                  {m.issue_detail_updated_at()}:{" "}
                  <FormattedDateTime
                    value={issue.updatedAt}
                    preset="dateTime"
                  />
                </span>
              )}
              <span>
                {m.issue_detail_reporter()}:{" "}
                <strong className="font-medium text-foreground">
                  {reporterName}
                </strong>
              </span>
            </div>
          </div>

          {!canEdit && (
            <p className="text-xs text-muted-foreground">
              {m.issue_detail_read_only_notice()}
            </p>
          )}
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[2fr_1fr] xl:gap-8">
            <div data-slot="issue-details-main-column" className="space-y-6">
              <div className="space-y-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="issue-detail-title">
                    {m.issue_detail_title_label()}
                  </Label>
                  <Controller
                    control={control}
                    name="title"
                    render={({ field }) => (
                      <Input
                        id="issue-detail-title"
                        autoComplete="off"
                        aria-invalid={Boolean(errors.title)}
                        {...field}
                        value={field.value ?? ""}
                        name="issue-detail-title"
                        disabled={isDisabled}
                      />
                    )}
                  />
                  {errors.title && (
                    <p role="alert" className="text-sm text-destructive">
                      {errors.title.message}
                    </p>
                  )}
                </div>

                <div className="grid gap-1.5">
                  <Label htmlFor="issue-detail-description">
                    {m.issue_detail_description_label()}
                  </Label>
                  <Textarea
                    id="issue-detail-description"
                    rows={6}
                    placeholder={m.issue_detail_description_placeholder()}
                    disabled={isDisabled}
                    aria-invalid={Boolean(errors.description)}
                    {...register("description")}
                  />
                  {errors.description && (
                    <p role="alert" className="text-sm text-destructive">
                      {errors.description.message}
                    </p>
                  )}
                </div>
              </div>

              {attachmentsSlot && (
                <div data-slot="issue-attachments-slot">{attachmentsSlot}</div>
              )}
              <div data-slot="issue-linking-slot">
                {linkingSlot ?? (
                  <IssueLinkingFields
                    organizationId={organizationId}
                    projectId={projectId}
                    issue={issue}
                    control={control}
                    errors={errors}
                    isDisabled={isDisabled}
                  />
                )}
              </div>
              {relationsSlot && (
                <div data-slot="issue-relations-slot">{relationsSlot}</div>
              )}
            </div>

            <div
              data-slot="issue-details-properties-column"
              className="space-y-4"
            >
              <IssuePropertiesFields
                control={control}
                register={register}
                errors={errors}
                statuses={statuses}
                types={types}
                resolutions={resolutions}
                previewLoggedMinutes={previewLogged}
                previewEstimatedMinutes={previewEstimated}
                isDisabled={isDisabled}
              />

              <IssueAssigneesField
                control={control}
                errors={errors}
                projectMembers={projectMembers}
                canEdit={canEdit}
                isDisabled={isDisabled}
              />

              {sprintsSlot && (
                <div data-slot="issue-sprints-slot">{sprintsSlot}</div>
              )}
            </div>
          </div>

          {errors.root && (
            <div
              role="alert"
              className="rounded-md bg-destructive/15 p-3 text-sm text-destructive"
            >
              {errors.root.message}
            </div>
          )}

          {savedNotice && (
            <div
              role="status"
              className="rounded-md bg-emerald-500/15 p-3 text-sm text-emerald-700 dark:text-emerald-400"
            >
              {m.issue_detail_saved()}
            </div>
          )}
        </CardContent>

        {canEdit && (
          <CardFooter className="justify-end border-t">
            <Button type="submit" disabled={isSubmitting || !isDirty}>
              {isSubmitting && (
                <Loader2Icon
                  className="size-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              <span>{m.issue_detail_save_changes()}</span>
            </Button>
          </CardFooter>
        )}
      </form>
    </Card>
  )
}
