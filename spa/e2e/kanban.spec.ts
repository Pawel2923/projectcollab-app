import { test, expect, type Page } from "@playwright/test"

test.use({ locale: "pl-PL" })

const AUTHENTICATED_USER = {
  "@id": "/core-api/users/42",
  "@type": "User",
  id: 42,
  email: "john.doe@example.com",
  username: "John Doe",
  roles: ["ROLE_USER"],
  isVerified: true,
}

interface MockStatus {
  id: number
  value: string
}

interface MockType {
  id: number
  value: string
}

interface MockSprint {
  id: number
  name: string
  goal: string | null
  status: "created" | "started" | "completed"
  isArchived: boolean
  startDate: string
  endDate: string
}

interface MockIssue {
  id: number
  key: string
  title: string
  status: string
  type: string
  resolution: string | null
  priority: "low" | "medium" | "high" | "critical"
  estimated: number | null
  loggedTime: number | null
  endDate: string | null
  createdAt: string
  assignees: Array<{ "@id": string; email: string; username: string | null }>
}

interface SetupKanbanMocksOptions {
  projectRole?: "PRODUCT_OWNER" | "DEVELOPER" | "VIEWER"
  patchIssueStatusCode?: number
}

async function setupKanbanMocks(
  page: Page,
  options: SetupKanbanMocksOptions = {}
) {
  const projectRole = options.projectRole ?? "PRODUCT_OWNER"
  const patchIssueStatusCode = options.patchIssueStatusCode ?? 200

  let statuses: MockStatus[] = [
    { id: 1, value: "Do zrobienia" },
    { id: 2, value: "W trakcie" },
    { id: 3, value: "Gotowe" },
  ]
  let types: MockType[] = [
    { id: 1, value: "Zadanie" },
    { id: 2, value: "Błąd" },
  ]
  let sprints: MockSprint[] = [
    {
      id: 1,
      name: "Sprint 1",
      goal: "MVP",
      status: "started",
      isArchived: false,
      startDate: "2026-12-01T09:00:00Z",
      endDate: "2026-12-14T17:00:00Z",
    },
    {
      id: 2,
      name: "Sprint 2",
      goal: "Kanban polish",
      status: "created",
      isArchived: false,
      startDate: "2026-12-15T09:00:00Z",
      endDate: "2026-12-28T17:00:00Z",
    },
  ]
  let issues: MockIssue[] = [
    {
      id: 101,
      key: "WEB-1",
      title: "Build Kanban board",
      status: "/core-api/issue_statuses/1",
      type: "/core-api/issue_types/1",
      resolution: null,
      priority: "high",
      estimated: 150,
      loggedTime: 30,
      endDate: "2026-12-20T12:00:00Z",
      createdAt: "2026-12-01T08:00:00Z",
      assignees: [
        {
          "@id": "/core-api/users/42",
          email: "john.doe@example.com",
          username: "John Doe",
        },
      ],
    },
    {
      id: 102,
      key: "WEB-2",
      title: "Fix sidebar alignment",
      status: "/core-api/issue_statuses/2",
      type: "/core-api/issue_types/2",
      resolution: null,
      priority: "low",
      estimated: 60,
      loggedTime: 0,
      endDate: null,
      createdAt: "2026-12-02T08:00:00Z",
      assignees: [],
    },
  ]

  let nextStatusId = 10
  let nextTypeId = 10
  let nextSprintId = 10

  const recordedIssueQueries: string[] = []
  const recordedIssuePatches: Array<{
    url: string
    contentType: string | undefined
    body: unknown
  }> = []
  const recordedStatusCreates: unknown[] = []
  const recordedTypeCreates: unknown[] = []
  const recordedSprintCreates: unknown[] = []
  const recordedSprintPatches: Array<{ id: number; body: unknown }> = []

  await page.route("**/.well-known/mercure*", async (route) => {
    await route.abort()
  })

  await page.route("**/core-api/users/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify(AUTHENTICATED_USER),
    })
  })

  await page.route("**/core-api/auth/refresh", async (route) => {
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ message: "No refresh token" }),
    })
  })

  await page.route("**/core-api/organizations/1", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        "@id": "/core-api/organizations/1",
        id: 1,
        name: "Acme Engineering",
      }),
    })
  })

  await page.route(/\/core-api\/organization_members\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [
          {
            "@id": "/core-api/organization_members/101",
            id: 101,
            organization: "/core-api/organizations/1",
            member: {
              "@id": "/core-api/users/42",
              id: 42,
              email: "john.doe@example.com",
              username: "John Doe",
            },
            role: { value: "MEMBER" },
            isBlocked: false,
            joinedAt: "2026-10-01T10:00:00Z",
          },
        ],
        totalItems: 1,
      }),
    })
  })

  await page.route("**/core-api/projects/11", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        "@id": "/core-api/projects/11",
        id: 11,
        name: "Web Platform",
        organization: "/core-api/organizations/1",
        isArchived: false,
        projectMembers: ["/core-api/project_members/1"],
      }),
    })
  })

  await page.route(/\/core-api\/project_members\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [
          {
            "@id": "/core-api/project_members/1",
            id: 1,
            project: "/core-api/projects/11",
            member: {
              "@id": "/core-api/users/42",
              id: 42,
              email: "john.doe@example.com",
              username: "John Doe",
            },
            role: { value: projectRole },
            isBlocked: false,
            joinedAt: "2026-10-01T10:00:00Z",
          },
        ],
        totalItems: 1,
      }),
    })
  })

  await page.route(/\/core-api\/issue_statuses(\?|$|\/\d+$)/, async (route) => {
    const method = route.request().method()
    const url = route.request().url()

    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          member: statuses.map((s) => ({
            "@id": `/core-api/issue_statuses/${s.id}`,
            id: s.id,
            value: s.value,
          })),
          totalItems: statuses.length,
        }),
      })
      return
    }

    if (method === "POST") {
      const body = route.request().postDataJSON() as {
        value: string
        project: string
      }
      recordedStatusCreates.push(body)
      const created: MockStatus = { id: nextStatusId++, value: body.value }
      statuses = [...statuses, created]
      await route.fulfill({
        status: 201,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": `/core-api/issue_statuses/${created.id}`,
          id: created.id,
          value: created.value,
        }),
      })
      return
    }

    const idMatch = url.match(/\/issue_statuses\/(\d+)$/)
    const statusId = idMatch?.[1] ? Number.parseInt(idMatch[1], 10) : 0

    if (method === "PATCH") {
      const body = route.request().postDataJSON() as { value: string }
      statuses = statuses.map((s) =>
        s.id === statusId ? { ...s, value: body.value } : s
      )
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": `/core-api/issue_statuses/${statusId}`,
          id: statusId,
          value: body.value,
        }),
      })
      return
    }

    if (method === "DELETE") {
      statuses = statuses.filter((s) => s.id !== statusId)
      await route.fulfill({ status: 204 })
      return
    }

    await route.continue()
  })

  await page.route(/\/core-api\/issue_types(\?|$|\/\d+$)/, async (route) => {
    const method = route.request().method()
    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          member: types.map((t) => ({
            "@id": `/core-api/issue_types/${t.id}`,
            id: t.id,
            value: t.value,
          })),
          totalItems: types.length,
        }),
      })
      return
    }

    if (method === "POST") {
      const body = route.request().postDataJSON() as {
        value: string
        project: string
      }
      recordedTypeCreates.push(body)
      const created: MockType = { id: nextTypeId++, value: body.value }
      types = [...types, created]
      await route.fulfill({
        status: 201,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": `/core-api/issue_types/${created.id}`,
          id: created.id,
          value: created.value,
        }),
      })
      return
    }

    await route.fulfill({ status: 204 })
  })

  await page.route(/\/core-api\/resolutions\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [
          { "@id": "/core-api/resolutions/1", id: 1, value: "Wdrożone" },
        ],
        totalItems: 1,
      }),
    })
  })

  await page.route(/\/core-api\/sprints(\?|$|\/\d+$)/, async (route) => {
    const method = route.request().method()
    const url = route.request().url()

    if (method === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          member: sprints.map((s) => ({
            "@id": `/core-api/sprints/${s.id}`,
            ...s,
          })),
          totalItems: sprints.length,
        }),
      })
      return
    }

    if (method === "POST") {
      const body = route.request().postDataJSON() as {
        name: string
        goal?: string
        startDate: string
        endDate: string
        project: string
      }
      recordedSprintCreates.push(body)
      const created: MockSprint = {
        id: nextSprintId++,
        name: body.name,
        goal: body.goal ?? null,
        status: "created",
        isArchived: false,
        startDate: body.startDate,
        endDate: body.endDate,
      }
      sprints = [...sprints, created]
      await route.fulfill({
        status: 201,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": `/core-api/sprints/${created.id}`,
          ...created,
        }),
      })
      return
    }

    if (method === "PATCH") {
      const idMatch = url.match(/\/sprints\/(\d+)$/)
      const sprintId = idMatch?.[1] ? Number.parseInt(idMatch[1], 10) : 0
      const body = route.request().postDataJSON() as {
        status: "created" | "started" | "completed"
      }
      recordedSprintPatches.push({ id: sprintId, body })
      sprints = sprints.map((s) =>
        s.id === sprintId ? { ...s, status: body.status } : s
      )
      const updated = sprints.find((s) => s.id === sprintId)!
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": `/core-api/sprints/${updated.id}`,
          ...updated,
        }),
      })
      return
    }

    await route.continue()
  })

  await page.route(/\/core-api\/issues(\?|$|\/\d+$)/, async (route) => {
    const method = route.request().method()
    const url = new URL(route.request().url())

    if (method === "GET") {
      recordedIssueQueries.push(url.search)
      const priorityFilter = url.searchParams.get("priority")
      const priorityFromNum: Record<string, string> = {
        "1": "low",
        "2": "medium",
        "3": "high",
        "4": "critical",
      }
      const filtered = priorityFilter
        ? issues.filter((i) => i.priority === priorityFromNum[priorityFilter])
        : issues

      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          member: filtered.map((issue) => ({
            "@id": `/core-api/issues/${issue.id}`,
            ...issue,
          })),
          totalItems: filtered.length,
        }),
      })
      return
    }

    if (method === "PATCH") {
      const body = route.request().postDataJSON() as { status: string }
      recordedIssuePatches.push({
        url: url.pathname,
        contentType: route.request().headers()["content-type"],
        body,
      })

      if (patchIssueStatusCode !== 200) {
        await route.fulfill({
          status: patchIssueStatusCode,
          contentType: "application/ld+json",
          body: JSON.stringify({ detail: "Access denied" }),
        })
        return
      }

      const idMatch = url.pathname.match(/\/issues\/(\d+)$/)
      const issueId = idMatch?.[1] ? Number.parseInt(idMatch[1], 10) : 0
      issues = issues.map((issue) =>
        issue.id === issueId ? { ...issue, status: body.status } : issue
      )
      const updated = issues.find((i) => i.id === issueId)!
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": `/core-api/issues/${updated.id}`,
          ...updated,
        }),
      })
      return
    }

    await route.continue()
  })

  return {
    recordedIssueQueries,
    recordedIssuePatches,
    recordedStatusCreates,
    recordedTypeCreates,
    recordedSprintCreates,
    recordedSprintPatches,
  }
}

async function dragCardToColumn(
  page: Page,
  cardTestId: string,
  columnTestId: string
) {
  const card = page.getByTestId(cardTestId)
  const column = page.getByTestId(columnTestId)

  await expect(card).toHaveClass(/cursor-grab/)

  const cardBox = await card.boundingBox()
  const columnBox = await column.boundingBox()
  if (!cardBox || !columnBox) {
    throw new Error("Could not resolve bounding boxes for drag-and-drop")
  }

  const startX = cardBox.x + cardBox.width / 2
  const startY = cardBox.y + cardBox.height / 2
  const endX = columnBox.x + columnBox.width / 2
  const endY = columnBox.y + Math.min(120, columnBox.height / 2)

  await page.mouse.move(startX, startY)
  await page.mouse.down()
  await page.mouse.move(startX + 15, startY + 5, { steps: 5 })
  await page.mouse.move(endX, endY, { steps: 12 })
  await page.mouse.up()
}

test.describe("Kanban Board", () => {
  test("navigates from Summary to Kanban board and renders columns and cards", async ({
    page,
    isMobile,
  }) => {
    await setupKanbanMocks(page)

    await page.goto("./organizations/1/projects/11/summary")
    const projectNav = page.locator(
      isMobile
        ? "nav[aria-label='Nawigacja projektu']"
        : "aside[aria-label='Nawigacja projektu']"
    )
    await projectNav.getByRole("link", { name: "Tablica Kanban" }).click()

    await expect(page).toHaveURL(
      /\/spa\/organizations\/1\/projects\/11\/table$/
    )
    await expect(
      page.getByRole("heading", { name: "Tablica Kanban" })
    ).toBeVisible()

    const activeSprintBanner = page.getByTestId("kanban-active-sprint")
    await expect(activeSprintBanner).toBeVisible()
    await expect(activeSprintBanner.getByText("Aktywny sprint")).toBeVisible()
    await expect(activeSprintBanner.getByText("Sprint 1")).toBeVisible()
    await expect(activeSprintBanner.getByText(/MVP/)).toBeVisible()

    const todoColumn = page.getByTestId("kanban-column-1")
    const inProgressColumn = page.getByTestId("kanban-column-2")
    const doneColumn = page.getByTestId("kanban-column-3")

    await expect(todoColumn.getByText("WEB-1")).toBeVisible()
    await expect(todoColumn.getByText("Build Kanban board")).toBeVisible()
    await expect(todoColumn.getByText("2h 30m")).toBeVisible()
    await expect(inProgressColumn.getByText("WEB-2")).toBeVisible()
    await expect(doneColumn.getByText("Brak zadań")).toBeVisible()
  })

  test("moves an issue between columns via drag-and-drop and persists via merge-patch", async ({
    page,
  }) => {
    const mocks = await setupKanbanMocks(page)

    await page.goto("./organizations/1/projects/11/table")
    await expect(
      page.getByTestId("kanban-column-1").getByText("WEB-1")
    ).toBeVisible()

    await dragCardToColumn(page, "kanban-issue-101", "kanban-column-3")

    await expect(
      page.getByText("Status zadania został zaktualizowany.")
    ).toBeVisible()
    await expect(
      page.getByTestId("kanban-column-3").getByText("WEB-1")
    ).toBeVisible()
    expect(mocks.recordedIssuePatches).toHaveLength(1)
    expect(mocks.recordedIssuePatches[0]?.contentType).toContain(
      "application/merge-patch+json"
    )
    expect(mocks.recordedIssuePatches[0]?.body).toEqual({
      status: "/core-api/issue_statuses/3",
    })
  })

  test("rolls back optimistic move and displays error banner on 403", async ({
    page,
  }) => {
    await setupKanbanMocks(page, { patchIssueStatusCode: 403 })

    await page.goto("./organizations/1/projects/11/table")
    await expect(
      page.getByTestId("kanban-column-1").getByText("WEB-1")
    ).toBeVisible()

    await dragCardToColumn(page, "kanban-issue-101", "kanban-column-2")

    await expect(
      page.getByText("Nie masz uprawnień do zmiany statusu tego zadania.")
    ).toBeVisible()
    await expect(
      page.getByTestId("kanban-column-1").getByText("WEB-1")
    ).toBeVisible()
  })

  test("filters and sorts issues and clears active chips", async ({ page }) => {
    const mocks = await setupKanbanMocks(page)

    await page.goto("./organizations/1/projects/11/table")
    await expect(page.getByText("WEB-2")).toBeVisible()

    // Filter by priority = high
    await page.getByRole("button", { name: "Filtruj" }).click()
    await page.getByRole("combobox", { name: "Pole" }).click()
    await page.getByRole("option", { name: "Priorytet" }).click()
    await page.getByRole("combobox", { name: "Wartość" }).click()
    await page.getByRole("option", { name: "Wysoki" }).click()
    await page.getByRole("button", { name: "Dodaj filtr" }).click()
    await page.getByRole("button", { name: "Zastosuj filtry" }).click()

    await expect(page.getByText("WEB-1")).toBeVisible()
    await expect(page.getByText("WEB-2")).not.toBeVisible()
    expect(
      mocks.recordedIssueQueries.some((q) => q.includes("priority=3"))
    ).toBe(true)

    // Add sort by priority desc
    await page.getByRole("button", { name: "Sortuj" }).click()
    await page.getByRole("combobox", { name: "Sortuj według" }).click()
    await page.getByRole("option", { name: "Priorytet" }).click()
    await page.getByRole("combobox", { name: "Kierunek" }).click()
    await page.getByRole("option", { name: "Malejąco" }).click()

    expect(
      mocks.recordedIssueQueries.some((q) =>
        q.includes("order%5Bpriority%5D=desc")
      )
    ).toBe(true)

    // Close popover and clear all active chips
    await page.getByRole("button", { name: "Zamknij" }).click()
    await page
      .getByRole("button", { name: "Wyczyść wszystkie filtry i sortowania" })
      .click()

    await expect(page.getByText("WEB-2")).toBeVisible()
  })

  test("manages statuses, types, and sprints inside Board Settings dialog", async ({
    page,
  }) => {
    const mocks = await setupKanbanMocks(page)

    await page.goto("./organizations/1/projects/11/table")
    await page.getByRole("button", { name: "Ustawienia tablicy" }).click()

    // Statuses tab: add a new status and verify project IRI is sent
    await page.getByPlaceholder("Nazwa statusu...").fill("Weryfikacja")
    await page.getByRole("button", { name: "Dodaj status" }).click()
    await expect(page.getByText("Weryfikacja").first()).toBeVisible()
    expect(mocks.recordedStatusCreates).toContainEqual({
      value: "Weryfikacja",
      project: "/core-api/projects/11",
    })

    // Types tab: add a new issue type
    await page.getByRole("tab", { name: "Typy" }).click()
    await page.getByPlaceholder("Nazwa typu...").fill("Epik")
    await page.getByRole("button", { name: "Dodaj typ" }).click()
    await expect(page.getByText("Epik")).toBeVisible()
    expect(mocks.recordedTypeCreates).toContainEqual({
      value: "Epik",
      project: "/core-api/projects/11",
    })

    // Sprints tab: switch active sprint & create a new sprint
    await page.getByRole("tab", { name: "Sprinty" }).click()
    await page.getByRole("combobox", { name: "Aktualny sprint" }).click()
    await page.getByRole("option", { name: /Sprint 2/ }).click()
    await page.getByRole("button", { name: "Zmień" }).click()

    await expect
      .poll(() => mocks.recordedSprintPatches)
      .toEqual([
        { id: 1, body: { status: "completed" } },
        { id: 2, body: { status: "started" } },
      ])

    await page.getByLabel("Nazwa *").fill("Sprint 3")
    await page.getByLabel("Cel").fill("Release")
    await page.getByLabel("Data i godzina rozpoczęcia").fill("2027-01-10T09:00")
    await page.getByLabel("Data i godzina zakończenia").fill("2027-01-24T17:00")
    await page.getByRole("button", { name: "Dodaj sprint" }).click()

    await expect(page.getByText("Sprint 3", { exact: true })).toBeVisible()
    expect(mocks.recordedSprintCreates).toHaveLength(1)

    await page.getByRole("button", { name: "Zamknij" }).click()
    await expect(
      page.getByTestId("kanban-active-sprint").getByText("Sprint 2")
    ).toBeVisible()
  })

  test("reorders Kanban columns by dragging statuses in Board Settings and persists across reload", async ({
    page,
  }) => {
    await setupKanbanMocks(page)

    await page.goto("./organizations/1/projects/11/table")
    await expect(page.locator("[data-testid^='kanban-column-']")).toHaveCount(3)

    // Initial order: Do zrobienia (1), W trakcie (2), Gotowe (3)
    const getColumnHeadings = () =>
      page
        .locator("[data-testid^='kanban-column-'] h2")
        .evaluateAll((nodes) => nodes.map((node) => node.textContent?.trim()))

    expect(await getColumnHeadings()).toEqual([
      "Do zrobienia",
      "W trakcie",
      "Gotowe",
    ])

    await page.getByRole("button", { name: "Ustawienia tablicy" }).click()

    const handle = page.getByTestId("metadata-drag-handle-3")
    const targetRow = page.getByTestId("metadata-row-1")
    await expect(handle).toBeVisible()
    await expect(targetRow).toBeVisible()
    // Wait for dialog open scale transition (150ms) to finish before reading bounding boxes
    await page.waitForTimeout(200)

    const handleBox = await handle.boundingBox()
    const targetBox = await targetRow.boundingBox()
    if (!handleBox || !targetBox) {
      throw new Error("Could not resolve status drag bounding boxes")
    }

    const startX = handleBox.x + handleBox.width / 2
    const startY = handleBox.y + handleBox.height / 2
    const endX = targetBox.x + targetBox.width / 2
    const endY = targetBox.y + targetBox.height / 2

    await page.mouse.move(startX, startY)
    await page.mouse.down()
    await page.mouse.move(startX, startY - 10, { steps: 4 })
    await page.mouse.move(endX, endY, { steps: 10 })

    // Verify drag overlay is portaled to viewport (aligned with target row, no horizontal dialog overflow)
    const overlay = page.getByTestId("metadata-drag-overlay")
    await expect(overlay).toBeVisible()
    const overlayBox = await overlay.boundingBox()
    expect(overlayBox).not.toBeNull()
    if (overlayBox) {
      expect(Math.abs(overlayBox.x - targetBox.x)).toBeLessThan(12)
      expect(Math.abs(overlayBox.y - targetBox.y)).toBeLessThan(24)
    }
    const dialogHasHorizontalOverflow = await page
      .locator("[data-slot='dialog-content']")
      .evaluate((el) => el.scrollWidth > el.clientWidth)
    expect(dialogHasHorizontalOverflow).toBe(false)

    await page.mouse.up()

    await page.getByRole("button", { name: "Zamknij" }).click()

    await expect
      .poll(getColumnHeadings)
      .toEqual(["Gotowe", "Do zrobienia", "W trakcie"])

    await page.reload()
    await expect(page.locator("[data-testid^='kanban-column-']")).toHaveCount(3)
    expect(await getColumnHeadings()).toEqual([
      "Gotowe",
      "Do zrobienia",
      "W trakcie",
    ])
  })

  test("uses a dark tertiary background for active sort/filter items in dark mode", async ({
    page,
  }) => {
    await setupKanbanMocks(page)

    await page.addInitScript(() => {
      window.localStorage.setItem("theme", "dark")
    })

    await page.goto("./organizations/1/projects/11/table")
    await expect(page.locator("html")).toHaveClass(/dark/)

    await page.getByRole("button", { name: "Sortuj" }).click()
    await page.getByRole("combobox", { name: "Sortuj według" }).click()
    await page.getByRole("option", { name: "Priorytet" }).click()
    await page.getByRole("combobox", { name: "Kierunek" }).click()
    await page.getByRole("option", { name: "Malejąco" }).click()

    const activeSortItem = page.locator(".bg-tertiary").first()
    await expect(activeSortItem).toBeVisible()

    const bgColor = await activeSortItem.evaluate(
      (el) => window.getComputedStyle(el).backgroundColor
    )
    expect(bgColor).not.toBe("rgb(234, 234, 236)")
  })
})
