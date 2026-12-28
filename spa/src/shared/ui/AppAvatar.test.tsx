import { describe, it, expect } from "vitest"
import { renderToString } from "react-dom/server"
import { Building2 } from "lucide-react"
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

  it("renders a JSX icon directly without wrapping it in cap-trim", () => {
    const html = renderToString(
      <AppAvatar icon={<Building2 data-testid="org-icon" />} size="medium" />
    )
    expect(html).toContain('data-testid="org-icon"')
    expect(html).toContain("<svg")
    expect(html).not.toContain("cap-trim")
  })

  it("applies size-specific default SVG sizing classes for icons", () => {
    const smallHtml = renderToString(
      <AppAvatar icon={<Building2 />} size="small" />
    )
    const mediumHtml = renderToString(
      <AppAvatar icon={<Building2 />} size="medium" />
    )
    const largeHtml = renderToString(
      <AppAvatar icon={<Building2 />} size="large" />
    )

    expect(smallHtml).toContain(
      "[&amp;_svg:not([class*=&#x27;size-&#x27;])]:size-3.5"
    )
    expect(mediumHtml).toContain(
      "[&amp;_svg:not([class*=&#x27;size-&#x27;])]:size-4"
    )
    expect(largeHtml).toContain(
      "[&amp;_svg:not([class*=&#x27;size-&#x27;])]:size-5"
    )
  })

  it("uses custom ariaLabel or falls back to Avatar when rendering an icon", () => {
    const withoutLabel = renderToString(
      <AppAvatar icon={<Building2 />} size="medium" />
    )
    expect(withoutLabel).toContain('aria-label="Avatar"')
    expect(withoutLabel).not.toContain("Avatar undefined")

    const withLabel = renderToString(
      <AppAvatar
        icon={<Building2 />}
        size="medium"
        isCircle={false}
        ariaLabel="Organization icon"
      />
    )
    expect(withLabel).toContain('aria-label="Organization icon"')
    expect(withLabel).toContain("rounded-lg")
  })

  it("renders an img element with object-cover when src is provided", () => {
    const html = renderToString(
      <AppAvatar
        initials="AB"
        size="large"
        src="/core-api/users/1/image?v=abc123"
        ariaLabel="Alice"
      />
    )
    expect(html).toContain("<img")
    expect(html).toContain('src="/core-api/users/1/image?v=abc123"')
    expect(html).toContain('alt="Alice"')
    expect(html).toContain("object-cover")
  })

  it("falls back to initials when src is null or whitespace", () => {
    const nullHtml = renderToString(
      <AppAvatar initials="AB" size="large" src={null} />
    )
    const emptyHtml = renderToString(
      <AppAvatar initials="AB" size="large" src="   " />
    )
    expect(nullHtml).not.toContain("<img")
    expect(nullHtml).toContain("AB")
    expect(emptyHtml).not.toContain("<img")
    expect(emptyHtml).toContain("AB")
  })

  it("allows https, relative path, and blob URLs for avatar src", () => {
    const httpsHtml = renderToString(
      <AppAvatar
        initials="AB"
        size="large"
        src="https://cdn.example.com/avatar.webp"
      />
    )
    const blobHtml = renderToString(
      <AppAvatar
        initials="AB"
        size="large"
        src="blob:https://example.com/550e8400-e29b-41d4-a716-446655440000"
      />
    )
    expect(httpsHtml).toContain('src="https://cdn.example.com/avatar.webp"')
    expect(blobHtml).toContain(
      'src="blob:https://example.com/550e8400-e29b-41d4-a716-446655440000"'
    )
  })

  it("rejects unsafe avatar src schemes and falls back to initials", () => {
    const unsafeSources = [
      "javascript:alert(1)",
      "data:image/svg+xml,<svg onload=alert(1)>",
      "http://insecure.example.com/avatar.png",
      "//evil.example.com/avatar.png",
      "/\\evil.example.com/avatar.png",
      "vbscript:msgbox(1)",
    ]

    for (const src of unsafeSources) {
      const html = renderToString(
        <AppAvatar initials="AB" size="large" src={src} />
      )
      expect(html).not.toContain("<img")
      expect(html).toContain("AB")
    }
  })
})
