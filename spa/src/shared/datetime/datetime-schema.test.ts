import { describe, expect, it } from "vitest"
import { setLocale } from "@/paraglide/runtime"
import {
  optionalLocalDateTimeSchema,
  requiredLocalDateTimeSchema,
  toUtcPayloadValue,
} from "./datetime-schema"

describe("datetime-schema", () => {
  it("validates required datetime-local values and rejects empty or malformed input", () => {
    setLocale("en", { reload: false })
    const schema = requiredLocalDateTimeSchema()

    expect(schema.safeParse("2026-11-30T15:00").success).toBe(true)
    expect(schema.safeParse("").success).toBe(false)
    expect(schema.safeParse("2026-02-30T15:00").success).toBe(false)
  })

  it("accepts empty string or undefined for optional datetime-local values", () => {
    setLocale("en", { reload: false })
    const schema = optionalLocalDateTimeSchema()

    expect(schema.safeParse(undefined).success).toBe(true)
    expect(schema.safeParse("").success).toBe(true)
    expect(schema.safeParse("2026-11-30T15:00").success).toBe(true)
    expect(schema.safeParse("invalid").success).toBe(false)
  })

  it("converts validated local datetime form values to UTC ISO payloads", () => {
    const localInput = "2026-11-30T15:00"
    expect(toUtcPayloadValue(localInput)).toBe(
      new Date(localInput).toISOString()
    )
    expect(toUtcPayloadValue("")).toBeNull()
    expect(toUtcPayloadValue(undefined)).toBeNull()
    expect(toUtcPayloadValue(null)).toBeNull()
  })
})
