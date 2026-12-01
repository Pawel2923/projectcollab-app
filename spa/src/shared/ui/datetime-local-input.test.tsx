import { describe, expect, it } from "vitest"
import { renderToString } from "react-dom/server"
import { format } from "date-fns"
import { DateTimeLocalInput } from "./datetime-local-input"

describe("DateTimeLocalInput", () => {
  it("renders a native datetime-local input prefilled in local time from a UTC ISO string", () => {
    const utcIso = "2026-11-30T14:00:00Z"
    const expectedLocalValue = format(new Date(utcIso), "yyyy-MM-dd'T'HH:mm")

    const html = renderToString(
      <DateTimeLocalInput
        id="deadline"
        name="deadline"
        utcValue={utcIso}
        onUtcValueChange={() => {}}
      />
    )

    expect(html).toContain('type="datetime-local"')
    expect(html).toContain(`value="${expectedLocalValue}"`)
  })

  it("renders empty value when utcValue is null or undefined", () => {
    const html = renderToString(
      <DateTimeLocalInput
        id="deadline"
        utcValue={null}
        onUtcValueChange={() => {}}
      />
    )

    expect(html).toContain('type="datetime-local"')
    expect(html).toContain('value=""')
  })
})
