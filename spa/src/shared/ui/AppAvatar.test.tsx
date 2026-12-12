import { describe, it, expect } from "vitest"
import { renderToString } from "react-dom/server"
import { AppAvatar } from "./AppAvatar"

describe("Avatar", () => {
  it("renders small avatar with corresponding size classes", () => {
    const html = renderToString(<AppAvatar initials="AB" size="small" />)
    expect(html).toContain("h-6 w-6 text-xs")
    expect(html).toContain("AB")
  })

  it("renders medium avatar with corresponding size classes", () => {
    const html = renderToString(<AppAvatar initials="CD" size="medium" />)
    expect(html).toContain("h-8 w-8 text-sm")
    expect(html).toContain("CD")
  })

  it("renders large avatar with corresponding size classes", () => {
    const html = renderToString(<AppAvatar initials="EF" size="large" />)
    expect(html).toContain("h-10 w-10 text-sm")
    expect(html).toContain("EF")
  })

  it("renders circular avatar by default", () => {
    const html = renderToString(<AppAvatar initials="GH" size="medium" />)
    expect(html).toContain("rounded-full")
  })

  it("renders non-circular avatar when isCircle is false", () => {
    const html = renderToString(
      <AppAvatar initials="IJ" size="medium" isCircle={false} />
    )
    expect(html).toContain("rounded-lg")
    expect(html).toContain("after:rounded-lg")
  })

  it("renders custom aria label", () => {
    const html = renderToString(
      <AppAvatar initials="KL" size="medium" ariaLabel="User avatar for KL" />
    )
    expect(html).toContain('aria-label="User avatar for KL"')
  })

  it("wraps initials with cap-trim for optical centering and syncs primitive data-size", () => {
    const html = renderToString(<AppAvatar initials="D" size="large" />)
    expect(html).toContain('data-size="lg"')
    expect(html).toContain('<span class="leading-none cap-trim">D</span>')
  })

  it("applies custom className only to the root avatar and not the fallback", () => {
    const html = renderToString(
      <AppAvatar initials="MN" size="medium" className="ml-2" />
    )
    const matches = html.match(/ml-2/g) ?? []
    expect(matches).toHaveLength(1)
  })
})
