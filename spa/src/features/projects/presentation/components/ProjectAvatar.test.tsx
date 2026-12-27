import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { ProjectAvatar } from "./ProjectAvatar"

describe("ProjectAvatar", () => {
  it("renders the project image when imageUrl is provided", () => {
    const html = renderToString(
      <ProjectAvatar
        name="Web Platform"
        imageUrl="/core-api/projects/11/image?v=abc123"
        decorative={false}
      />
    )

    expect(html).toContain('src="/core-api/projects/11/image?v=abc123"')
    expect(html).toContain('alt="Web Platform"')
    expect(html).not.toContain(">WP<")
  })

  it("renders empty alt text when decorative is true and imageUrl is provided", () => {
    const html = renderToString(
      <ProjectAvatar
        name="Web Platform"
        imageUrl="/core-api/projects/11/image?v=abc123"
        decorative
      />
    )

    expect(html).toContain('src="/core-api/projects/11/image?v=abc123"')
    expect(html).toContain('alt=""')
  })

  it("renders acronym fallback when imageUrl is null or empty", () => {
    const html = renderToString(
      <ProjectAvatar name="Web Platform" imageUrl={null} decorative={false} />
    )

    expect(html).not.toContain("<img")
    expect(html).toContain("WP")
    expect(html).toContain('aria-label="Web Platform"')
  })
})
