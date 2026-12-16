import { describe, it, expect } from "vitest"
import { renderToString } from "react-dom/server"
import {
  Badge,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  Tabs,
  TabsList,
  TabsTrigger,
} from "./index"

describe("Optical vertical alignment in interactive UI primitives", () => {
  it("applies cap-trim optical centering to DropdownMenu items", () => {
    const html = renderToString(
      <DropdownMenu open>
        <DropdownMenuItem>Settings</DropdownMenuItem>
        <DropdownMenuItem render={<a href="/members">Members</a>} />
        <DropdownMenuCheckboxItem checked>Notify</DropdownMenuCheckboxItem>
        <DropdownMenuRadioGroup value="a">
          <DropdownMenuRadioItem value="a">Option A</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenu>
    )

    expect(html).toContain('<span class="cap-trim">Settings</span>')
    expect(html).toContain('href="/members"')
    expect(html).toContain(">Members</a>")
    expect(html).toContain('<span class="cap-trim">Notify</span>')
    expect(html).toContain('<span class="cap-trim">Option A</span>')
  })

  it("applies cap-trim optical centering to TabsTrigger and Badge", () => {
    const html = renderToString(
      <>
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">Overview</TabsTrigger>
          </TabsList>
        </Tabs>
        <Badge>Active</Badge>
      </>
    )

    expect(html).toContain('<span class="cap-trim">Overview</span>')
    expect(html).toContain('<span class="cap-trim">Active</span>')
  })
})
