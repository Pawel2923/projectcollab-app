import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2Icon } from "lucide-react"
import { Controller, useForm } from "react-hook-form"
import { m } from "@/paraglide/messages"
import {
  getAppLocale,
  getLocaleLabel,
  SUPPORTED_LOCALES,
  type AppLocale,
} from "@/shared/i18n"
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui"
import {
  createGenerateReportSchema,
  type GenerateReportFormValues,
} from "../../application/validation/generate-report.schema"
import type { ProjectError } from "../../domain/errors/project-error"
import {
  DEFAULT_REPORT_FORMAT,
  DEFAULT_REPORT_TYPE,
  REPORT_FORMATS,
  REPORT_TYPES,
  type ReportFormat,
  type ReportType,
} from "../../domain/models/report"
import { useGenerateProjectReportMutation } from "../hooks/use-project-reports"

export interface GenerateReportFormProps {
  readonly projectId: number
}

function getReportTypeOptionLabel(type: ReportType): string {
  switch (type) {
    case "progress":
      return m.project_reports_type_progress()
    case "time":
      return m.project_reports_type_time()
    case "activity":
    default:
      return m.project_reports_type_activity()
  }
}

function getReportFormatOptionLabel(format: ReportFormat): string {
  switch (format) {
    case "csv":
      return m.project_reports_format_csv()
    case "xlsx":
      return m.project_reports_format_xlsx()
    case "pdf":
    default:
      return m.project_reports_format_pdf()
  }
}

function mapGenerateErrorMessage(error: ProjectError): string {
  if (error.kind === "forbidden") {
    return m.project_reports_generate_forbidden()
  }
  if (error.kind === "validation_error") {
    return error.violations[0]?.message ?? error.message
  }
  return m.project_reports_generate_error()
}

export function GenerateReportForm({ projectId }: GenerateReportFormProps) {
  const typeSelectId = React.useId()
  const formatSelectId = React.useId()
  const localeSelectId = React.useId()
  const dateFromId = React.useId()
  const dateToId = React.useId()

  const [feedback, setFeedback] = React.useState<{
    readonly kind: "success" | "error"
    readonly message: string
  } | null>(null)

  const generateMutation = useGenerateProjectReportMutation()

  const schema = React.useMemo(() => createGenerateReportSchema(), [])

  const {
    control,
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<GenerateReportFormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      type: DEFAULT_REPORT_TYPE,
      format: DEFAULT_REPORT_FORMAT,
      locale: getAppLocale(),
      dateFrom: "",
      dateTo: "",
    },
  })

  const isBusy = isSubmitting || generateMutation.isPending

  const onSubmit = async (values: GenerateReportFormValues) => {
    setFeedback(null)
    try {
      const result = await generateMutation.mutateAsync({
        projectId,
        type: values.type,
        format: values.format,
        locale: values.locale,
        dateFrom: values.dateFrom || undefined,
        dateTo: values.dateTo || undefined,
      })

      if (!result.ok) {
        setFeedback({
          kind: "error",
          message: mapGenerateErrorMessage(result.error),
        })
        return
      }

      setFeedback({
        kind: "success",
        message: m.project_reports_generate_success(),
      })
    } catch {
      setFeedback({
        kind: "error",
        message: m.project_reports_generate_error(),
      })
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{m.project_reports_config_title()}</CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(event) => {
            void handleSubmit(onSubmit)(event)
          }}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor={typeSelectId}>
              {m.project_reports_field_type()}
            </Label>
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Select<ReportType>
                  value={field.value}
                  onValueChange={(value) => {
                    if (value) {
                      field.onChange(value)
                    }
                  }}
                  disabled={isBusy}
                >
                  <SelectTrigger id={typeSelectId} className="w-full">
                    <SelectValue
                      placeholder={m.project_reports_type_placeholder()}
                    >
                      {getReportTypeOptionLabel(field.value)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {REPORT_TYPES.map((option) => (
                      <SelectItem key={option} value={option}>
                        {getReportTypeOptionLabel(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label>{m.project_reports_field_date_range()}</Label>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label
                  htmlFor={dateFromId}
                  className="text-xs font-normal text-muted-foreground"
                >
                  {m.project_reports_field_date_from()}
                </Label>
                <Input
                  id={dateFromId}
                  type="date"
                  className="block"
                  disabled={isBusy}
                  aria-invalid={errors.dateFrom ? "true" : undefined}
                  {...register("dateFrom")}
                />
                {errors.dateFrom?.message && (
                  <p className="text-xs text-destructive" role="alert">
                    {errors.dateFrom.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label
                  htmlFor={dateToId}
                  className="text-xs font-normal text-muted-foreground"
                >
                  {m.project_reports_field_date_to()}
                </Label>
                <Input
                  id={dateToId}
                  type="date"
                  className="block"
                  disabled={isBusy}
                  aria-invalid={errors.dateTo ? "true" : undefined}
                  {...register("dateTo")}
                />
                {errors.dateTo?.message && (
                  <p className="text-xs text-destructive" role="alert">
                    {errors.dateTo.message}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor={formatSelectId}>
              {m.project_reports_field_format()}
            </Label>
            <Controller
              control={control}
              name="format"
              render={({ field }) => (
                <Select<ReportFormat>
                  value={field.value}
                  onValueChange={(value) => {
                    if (value) {
                      field.onChange(value)
                    }
                  }}
                  disabled={isBusy}
                >
                  <SelectTrigger id={formatSelectId} className="w-full">
                    <SelectValue
                      placeholder={m.project_reports_format_placeholder()}
                    >
                      {getReportFormatOptionLabel(field.value)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {REPORT_FORMATS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {getReportFormatOptionLabel(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor={localeSelectId}>
              {m.project_reports_field_locale()}
            </Label>
            <Controller
              control={control}
              name="locale"
              render={({ field }) => (
                <Select<AppLocale>
                  value={field.value}
                  onValueChange={(value) => {
                    if (value) {
                      field.onChange(value)
                    }
                  }}
                  disabled={isBusy}
                >
                  <SelectTrigger id={localeSelectId} className="w-full">
                    <SelectValue
                      placeholder={m.project_reports_locale_placeholder()}
                    >
                      {getLocaleLabel(field.value)}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {SUPPORTED_LOCALES.map((option) => (
                      <SelectItem key={option} value={option}>
                        {getLocaleLabel(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {feedback && (
            <div
              role={feedback.kind === "error" ? "alert" : "status"}
              className={
                feedback.kind === "error"
                  ? "rounded-md bg-destructive/15 p-3 text-sm text-destructive"
                  : "rounded-md bg-emerald-500/15 p-3 text-sm text-emerald-700 dark:text-emerald-400"
              }
            >
              {feedback.message}
            </div>
          )}

          <Button type="submit" className="mt-2 w-full" disabled={isBusy}>
            {isBusy && (
              <Loader2Icon className="size-4 animate-spin" aria-hidden="true" />
            )}
            <span>
              {isBusy
                ? m.project_reports_generate_submitting()
                : m.project_reports_generate_submit()}
            </span>
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
