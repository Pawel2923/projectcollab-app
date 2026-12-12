import { describe, it, expect } from "vitest"
import { renderToString } from "react-dom/server"
import { Button } from "./button"

describe("Button", () => {
  it("applies optical vertical text alignment classes and wraps plain text labels", () => {
    const html = renderToString(<Button>Dodaj zadanie</Button>)
    expect(html).toContain("leading-none")
    expect(html).toContain("[&amp;&gt;span]:cap-trim")
    expect(html).toContain('<span class="cap-trim">Dodaj zadanie</span>')
  })

  it("preserves element children such as icon and span labels", () => {
    const html = renderToString(
      <Button>
        <svg aria-hidden="true" />
        <span>Dodaj zadanie</span>
      </Button>
    )
    expect(html).toContain("<svg")
    expect(html).toContain("<span>Dodaj zadanie</span>")
    expect(html).toContain("[&amp;&gt;span]:cap-trim")
  })

  it("preserves rendered element children when render prop is used without children", () => {
    const html = renderToString(<Button render={<a href="/tasks">Tasks</a>} />)
    expect(html).toContain('href="/tasks"')
    expect(html).toContain(">Tasks</a>")
  })
})
