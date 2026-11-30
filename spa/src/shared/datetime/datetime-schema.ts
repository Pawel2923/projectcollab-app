import { z } from "zod"
import { m } from "@/paraglide/messages"
import {
  localDateTimeInputToUtcIso,
  parseLocalDateTimeInput,
} from "./datetime-local"
import type { UtcIsoString } from "./utc-instant"

export interface LocalDateTimeSchemaMessages {
  readonly required?: string
  readonly invalid?: string
}

export function requiredLocalDateTimeSchema(
  messages: LocalDateTimeSchemaMessages = {}
) {
  return z
    .string()
    .trim()
    .min(1, messages.required ?? m.validation_not_blank())
    .refine(
      (value) => parseLocalDateTimeInput(value) !== null,
      messages.invalid ?? m.validation_invalid_datetime()
    )
}

export function optionalLocalDateTimeSchema(
  messages: LocalDateTimeSchemaMessages = {}
) {
  return z
    .string()
    .trim()
    .optional()
    .refine(
      (value) =>
        value === undefined ||
        value === "" ||
        parseLocalDateTimeInput(value) !== null,
      messages.invalid ?? m.validation_invalid_datetime()
    )
}

export function toUtcPayloadValue(
  localValue: string | null | undefined
): UtcIsoString | null {
  if (localValue === null || localValue === undefined) {
    return null
  }

  const trimmed = localValue.trim()
  if (trimmed === "") {
    return null
  }

  const result = localDateTimeInputToUtcIso(trimmed)
  return result.ok ? result.value : null
}
