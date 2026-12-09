import { describe, expect, it } from "vitest"
import { m } from "@/paraglide/messages"
import { createProjectSchema } from "./create-project.schema"

describe("createProjectSchema", () => {
  it("accepts a trimmed project name within bounds", () => {
    const result = createProjectSchema.safeParse({ name: "  Web Platform  " })

    expect(result.success).toBe(true)
    if (result.success) {
      expect(result.data.name).toBe("Web Platform")
    }
  })

  it("rejects empty or whitespace-only names with localized error", () => {
    const result = createProjectSchema.safeParse({ name: "   " })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        m.projects_create_name_required()
      )
    }
  })

  it("rejects names longer than 255 characters", () => {
    const result = createProjectSchema.safeParse({ name: "a".repeat(256) })

    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toBe(
        m.projects_create_name_too_long()
      )
    }
  })

  it("accepts optional supported locale and rejects unsupported locale", () => {
    const withEnglish = createProjectSchema.safeParse({
      name: "Web Platform",
      locale: "en",
    })
    expect(withEnglish.success).toBe(true)
    if (withEnglish.success) {
      expect(withEnglish.data.locale).toBe("en")
    }

    const withOmittedLocale = createProjectSchema.safeParse({
      name: "Web Platform",
    })
    expect(withOmittedLocale.success).toBe(true)
    if (withOmittedLocale.success) {
      expect(withOmittedLocale.data.locale).toBeUndefined()
    }

    const withUnsupported = createProjectSchema.safeParse({
      name: "Web Platform",
      locale: "de",
    })
    expect(withUnsupported.success).toBe(false)
  })
})
