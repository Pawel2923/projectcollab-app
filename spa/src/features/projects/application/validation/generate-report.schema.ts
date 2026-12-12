import { z } from "zod"
import { m } from "@/paraglide/messages"
import { SUPPORTED_LOCALES } from "@/shared/i18n"
import { REPORT_FORMATS, REPORT_TYPES } from "../../domain/models/report"

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/

export function createGenerateReportSchema() {
  const optionalDateField = z
    .string()
    .refine((value) => value === "" || DATE_ONLY_PATTERN.test(value), {
      message: m.project_reports_validation_date_format(),
    })

  return z
    .object({
      type: z.enum(REPORT_TYPES),
      format: z.enum(REPORT_FORMATS),
      locale: z.enum(SUPPORTED_LOCALES),
      dateFrom: optionalDateField,
      dateTo: optionalDateField,
    })
    .refine(
      (data) => {
        if (data.dateFrom === "" || data.dateTo === "") {
          return true
        }
        return data.dateTo >= data.dateFrom
      },
      {
        path: ["dateTo"],
        message: m.project_reports_validation_date_range(),
      }
    )
}

export type GenerateReportFormValues = z.infer<
  ReturnType<typeof createGenerateReportSchema>
>
