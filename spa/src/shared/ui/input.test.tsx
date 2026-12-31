import { describe, expect, it } from "vitest"
import { renderToString } from "react-dom/server"
import { Input } from "./input"

describe("Input", () => {
  it("adds extension autofill opt-out attributes when autoComplete is off", () => {
    const html = renderToString(
      <Input id="project-name" name="project-name" autoComplete="off" />
    )

    expect(html).toContain('autoComplete="off"')
    expect(html).toContain('data-1p-ignore="true"')
    expect(html).toContain('data-lpignore="true"')
    expect(html).toContain('data-bwignore="true"')
    expect(html).toContain('data-protonpass-ignore="true"')
    expect(html).toContain('data-form-type="other"')
  })

  it("does not add extension autofill opt-out attributes for semantic autoComplete values", () => {
    const html = renderToString(
      <Input id="account-email" type="email" autoComplete="email" />
    )

    expect(html).toContain('autoComplete="email"')
    expect(html).not.toContain("data-1p-ignore")
    expect(html).not.toContain("data-lpignore")
    expect(html).not.toContain("data-bwignore")
    expect(html).not.toContain("data-protonpass-ignore")
    expect(html).not.toContain("data-form-type")
  })

  it("does not add extension autofill opt-out attributes when autoComplete is omitted", () => {
    const html = renderToString(<Input id="plain-input" type="text" />)

    expect(html).not.toContain("autoComplete=")
    expect(html).not.toContain("data-1p-ignore")
    expect(html).not.toContain("data-lpignore")
    expect(html).not.toContain("data-bwignore")
    expect(html).not.toContain("data-protonpass-ignore")
    expect(html).not.toContain("data-form-type")
  })
})
