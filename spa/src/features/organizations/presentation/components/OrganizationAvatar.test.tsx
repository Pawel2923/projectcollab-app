import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { OrganizationAvatar } from "./OrganizationAvatar"

describe("OrganizationAvatar", () => {
  it("renders responsive 24x24 mobile / 40x40 desktop image with object-cover", () => {
    const html = renderToStaticMarkup(
      <OrganizationAvatar
        name="Acme Corp"
        imageUrl="/core-api/organizations/1/image?v=abc123"
        decorative
      />
    )

    expect(html).toContain("size-6")
    expect(html).toContain("md:size-10")
    expect(html).toContain("object-cover")
    expect(html).toContain('alt=""')
    expect(html).toContain('src="/core-api/organizations/1/image?v=abc123"')
  })

  it("uses organization name as alt text when not decorative (e.g. collapsed sidebar)", () => {
    const html = renderToStaticMarkup(
      <OrganizationAvatar
        name="Acme Corp"
        imageUrl="/core-api/organizations/1/image?v=abc123"
        size="large"
        decorative={false}
      />
    )

    expect(html).toContain('alt="Acme Corp"')
  })

  it("renders deterministic acronym fallback when no imageUrl is provided", () => {
    const html = renderToStaticMarkup(
      <OrganizationAvatar name="Acme Corp" imageUrl={null} decorative={false} />
    )

    expect(html).not.toContain("<img")
    expect(html).toContain("AC")
    expect(html).toContain('role="img"')
    expect(html).toContain('aria-label="Acme Corp"')
  })
})
