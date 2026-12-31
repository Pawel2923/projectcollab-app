import { describe, expect, it, vi } from "vitest"
import { renderToString } from "react-dom/server"
import { ok } from "@/shared/result"
import { issueStatusNameSchema } from "../../application/validation/issue-metadata-item.schema"
import { BoardMetadataTab } from "./BoardMetadataTab"
import { BoardSprintsTab } from "./BoardSprintsTab"

describe("BoardSprintsTab", () => {
  it("renders sprint name with a domain-specific name attribute and disables autofill on name and goal inputs", () => {
    const html = renderToString(
      <BoardSprintsTab
        sprints={[]}
        isBusy={false}
        onCreateSprint={vi.fn(async () =>
          ok({
            id: 1,
            iri: "/core-api/sprints/1",
            name: "Sprint 1",
            goal: null,
            status: "created",
            isArchived: false,
            startDate: null,
            endDate: null,
            createdAt: "2026-12-01T10:00:00Z" as never,
            updatedAt: null,
          })
        )}
        onSelectActiveSprint={vi.fn(async () =>
          ok({
            id: 1,
            iri: "/core-api/sprints/1",
            name: "Sprint 1",
            goal: null,
            status: "started",
            isArchived: false,
            startDate: null,
            endDate: null,
            createdAt: "2026-12-01T10:00:00Z" as never,
            updatedAt: null,
          })
        )}
      />
    )

    const nameInput = html.match(/<input[^>]*id="board-sprint-name"[^>]*>/)?.[0]
    const goalInput = html.match(/<input[^>]*id="board-sprint-goal"[^>]*>/)?.[0]

    expect(nameInput).toBeDefined()
    expect(nameInput).toContain('name="board-sprint-name"')
    expect(nameInput).toContain('autoComplete="off"')
    expect(nameInput).toContain('data-1p-ignore="true"')
    expect(html).not.toContain('name="name"')
    expect(goalInput).toBeDefined()
    expect(goalInput).toContain('autoComplete="off"')
    expect(goalInput).toContain('data-1p-ignore="true"')
  })
})

describe("BoardMetadataTab", () => {
  it("disables autofill on the add metadata input", () => {
    const html = renderToString(
      <BoardMetadataTab
        items={[]}
        schema={issueStatusNameSchema}
        labels={{
          addHeading: "Add status",
          placeholder: "e.g., In Review",
          existingHeading: "Existing statuses",
          emptyMessage: "No statuses",
          addAriaLabel: "Add status",
          editAriaLabel: (name) => `Edit ${name}`,
          deleteAriaLabel: (name) => `Delete ${name}`,
          genericError: "Error",
        }}
        isBusy={false}
        onAdd={vi.fn(async () => ok(undefined))}
        onUpdate={vi.fn(async () => ok(undefined))}
        onDelete={vi.fn(async () => ok(undefined))}
      />
    )

    expect(html).toMatch(
      /<input[^>]*autoComplete="off"[^>]*data-1p-ignore="true"[^>]*placeholder="e\.g\., In Review"/
    )
  })
})
