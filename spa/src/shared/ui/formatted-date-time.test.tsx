import { describe, expect, it } from "vitest"
import { renderToString } from "react-dom/server"
import { setLocale } from "@/paraglide/runtime"
import { FormattedDateTime } from "./formatted-date-time"

describe("FormattedDateTime", () => {
  it("renders a semantic time element with raw UTC dateTime attribute and localized display text", () => {
    setLocale("pl", { reload: false })

    const html = renderToString(
      <FormattedDateTime
        value="2026-11-30T13:00:00Z"
        timeZone="Europe/Warsaw"
        preset="time"
      />
    )

    expect(html).toContain("<time")
    expect(html).toContain('dateTime="2026-11-30T13:00:00Z"')
    expect(html).toContain(">14:00</time>")
  })

  it("renders fallback text when value is missing", () => {
    const html = renderToString(
      <FormattedDateTime value={null} fallback="Not set" />
    )

    expect(html).toContain("Not set")
    expect(html).not.toContain("<time")
  })
})
