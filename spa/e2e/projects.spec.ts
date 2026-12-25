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

interface MockProjectRecord {
  id: number
  organizationId: number
  name: string
  projectMembers: string[]
}

interface SetupProjectsMocksOptions {
  organizationRole?: "CREATOR" | "ADMIN" | "MEMBER"
  projectRole?:
    | "CREATOR"
    | "ADMIN"
    | "PRODUCT_OWNER"
    | "SCRUM_MASTER"
    | "DEVELOPER"
    | "MEMBER"
    | "VIEWER"
  projectStatus?: number
  projects?: MockProjectRecord[]
  totalProjects?: number
}

async function setupProjectsMocks(
  page: Page,
  options: SetupProjectsMocksOptions = {}
) {
  const organizationId = 1
  const organizationRole = options.organizationRole ?? "CREATOR"
  const projectRole = options.projectRole ?? "PRODUCT_OWNER"
  const projectStatus = options.projectStatus ?? 200

  let projects: MockProjectRecord[] = options.projects ?? [
    {
      id: 11,
      organizationId,
      name: "Web Platform",
      projectMembers: [
        "/core-api/project_members/1",
        "/core-api/project_members/2",
      ],
    },
    {
      id: 12,
      organizationId,
      name: "Mobile App",
      projectMembers: ["/core-api/project_members/3"],
    },
  ]

  let nextProjectId = 20
  const createRequests: Array<{
    contentType: string | undefined
    body: unknown
  }> = []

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
        "@type": "Organization",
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
            role: { value: organizationRole },
            isBlocked: false,
            joinedAt: "2026-10-01T10:00:00Z",
          },
        ],
        totalItems: 1,
      }),
    })
  })

  await page.route(/\/core-api\/chats\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({ member: [], totalItems: 0 }),
    })
  })

  await page.route(/\/core-api\/projects\?/, async (route) => {
    const url = new URL(route.request().url())
    const pageParam = Number.parseInt(url.searchParams.get("page") ?? "1", 10)
    const itemsPerPage = Number.parseInt(
      url.searchParams.get("itemsPerPage") ?? "12",
      10
    )
    const start = (pageParam - 1) * itemsPerPage
    const sliced = projects.slice(start, start + itemsPerPage)

    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: sliced.map((project) => ({
          "@id": `/core-api/projects/${project.id}`,
          id: project.id,
          name: project.name,
          organization: `/core-api/organizations/${project.organizationId}`,
          isArchived: false,
          projectMembers: project.projectMembers,
        })),
        totalItems: options.totalProjects ?? projects.length,
      }),
    })
  })

  await page.route("**/core-api/projects", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue()
      return
    }

    const body = route.request().postDataJSON() as {
      name: string
      organization: string
    }
    createRequests.push({
      contentType: route.request().headers()["content-type"],
      body,
    })

    const created: MockProjectRecord = {
      id: nextProjectId++,
      organizationId,
      name: body.name,
      projectMembers: ["/core-api/project_members/99"],
    }
    projects = [created, ...projects]

    await route.fulfill({
      status: 201,
      contentType: "application/ld+json",
      body: JSON.stringify({
        "@id": `/core-api/projects/${created.id}`,
        id: created.id,
        name: created.name,
        organization: `/core-api/organizations/${created.organizationId}`,
        isArchived: false,
        projectMembers: created.projectMembers,
      }),
    })
  })

  await page.route(/\/core-api\/projects\/(\d+)$/, async (route) => {
    if (projectStatus !== 200) {
      await route.fulfill({
        status: projectStatus,
        contentType: "application/ld+json",
        body: JSON.stringify({ message: "Not found" }),
      })
      return
    }

    const match = route
      .request()
      .url()
      .match(/\/core-api\/projects\/(\d+)$/)
    const projectId = match?.[1] ? Number.parseInt(match[1], 10) : 11
    const found = projects.find((entry) => entry.id === projectId)

    if (!found) {
      await route.fulfill({
        status: 404,
        contentType: "application/ld+json",
        body: JSON.stringify({ message: "Not found" }),
      })
      return
    }

    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        "@id": `/core-api/projects/${found.id}`,
        "@type": "Project",
        id: found.id,
        name: found.name,
        organization: `/core-api/organizations/${found.organizationId}`,
        isArchived: false,
        projectMembers: found.projectMembers,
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

  await page.route(/\/core-api\/issue_statuses\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [
          { "@id": "/core-api/issue_statuses/1", id: 1, value: "Do zrobienia" },
          { "@id": "/core-api/issue_statuses/2", id: 2, value: "W trakcie" },
          { "@id": "/core-api/issue_statuses/3", id: 3, value: "Gotowe" },
        ],
        totalItems: 3,
      }),
    })
  })

  await page.route(/\/core-api\/sprints\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [],
        totalItems: 0,
      }),
    })
  })

  await page.route(/\/core-api\/issues\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [
          {
            "@id": "/core-api/issues/101",
            id: 101,
            key: "WEB-1",
            title: "Build project overview",
            status: "/core-api/issue_statuses/2",
            priority: "high",
            estimated: 180,
            loggedTime: 90,
            endDate: "2025-01-10T12:00:00Z",
          },
          {
            "@id": "/core-api/issues/102",
            id: 102,
            key: "WEB-2",
            title: "Set up routing",
            status: "/core-api/issue_statuses/3",
            priority: "low",
            estimated: 60,
            loggedTime: 60,
            endDate: null,
          },
        ],
        totalItems: 2,
      }),
    })
  })

  return { createRequests }
}

function getProjectNav(page: Page, isMobile: boolean) {
  return page.locator(
    isMobile
      ? "nav[aria-label='Nawigacja projektu']"
      : "aside[aria-label='Nawigacja projektu']"
  )
}

test.describe("Projects List & Overview", () => {
  test("navigates to organization projects, filters, creates a project, and opens project overview", async ({
    page,
    isMobile,
  }) => {
    const mocks = await setupProjectsMocks(page)

    await page.goto("./organizations/1/overview")
    const orgNav = page.locator(
      isMobile
        ? "nav[aria-label='Nawigacja organizacji']"
        : "aside[aria-label='Nawigacja organizacji']"
    )
    await orgNav.getByRole("link", { name: "Projekty" }).click()

    await expect(page).toHaveURL(/\/organizations\/1\/projects$/)
    await expect(page.getByRole("heading", { name: "Projekty" })).toBeVisible()
    await expect(page.getByText("Web Platform")).toBeVisible()
    await expect(page.getByText("Mobile App")).toBeVisible()

    // Filter projects client-side
    const searchInput = page.getByLabel("Szukaj projektów")
    await searchInput.fill("Mobile")
    await expect(page.getByText("Mobile App")).toBeVisible()
    await expect(page.getByText("Web Platform")).not.toBeVisible()
    await searchInput.fill("")

    // Create a new project
    await page.getByLabel("Nazwa projektu").fill("Analytics Hub")
    await page.getByRole("button", { name: "Utwórz projekt" }).click()

    await expect(
      page.getByText("Projekt został pomyślnie utworzony!")
    ).toBeVisible()
    await expect(page.getByText("Analytics Hub")).toBeVisible()
    expect(mocks.createRequests).toHaveLength(1)
    expect(mocks.createRequests[0]?.contentType).toContain(
      "application/ld+json"
    )
    expect(mocks.createRequests[0]?.body).toEqual({
      name: "Analytics Hub",
      organization: "/core-api/organizations/1",
      locale: "pl",
    })

    // Open Web Platform -> navigates to SPA project overview
    await page
      .getByRole("link", { name: "Otwórz projekt Web Platform" })
      .click()
    await expect(page).toHaveURL(/\/organizations\/1\/projects\/11\/summary$/)
    await expect(
      page.getByRole("heading", { name: "Podsumowanie" })
    ).toBeVisible()

    // ProjectSideNav replaces OrganizationSideNav
    const projectNav = getProjectNav(page, isMobile)
    await expect(projectNav.getByText("Web Platform")).toBeVisible()
    await expect(projectNav.getByText("WP", { exact: true })).toBeVisible()
    await expect(
      projectNav.getByRole("link", { name: "Tablica Kanban" })
    ).toHaveAttribute("href", "/organizations/1/projects/11/table")
    await expect(
      projectNav.getByRole("link", { name: "Lista zadań" })
    ).toHaveAttribute("href", "/organizations/1/projects/11/list")
    await expect(
      projectNav.getByRole("link", { name: "Sprinty" })
    ).toHaveAttribute("href", "/organizations/1/projects/11/sprints")
    await expect(
      projectNav.getByRole("link", { name: "Ustawienia" })
    ).toHaveAttribute("href", "/organizations/1/projects/11/settings")

    // Overview KPI metrics & lists
    await expect(
      page.getByText("Zarejestrowany czas: 2h 30m / Szacowany: 4h")
    ).toBeVisible()
    await expect(page.getByText("WEB-1")).toBeVisible()
    await expect(page.getByText("Build project overview").first()).toBeVisible()
    await expect(page.getByText("Wysoki", { exact: true })).toBeVisible()
  })

  test("redirects /projects/11 to /projects/11/summary and hides Settings for regular MEMBER", async ({
    page,
    isMobile,
  }) => {
    await setupProjectsMocks(page, {
      organizationRole: "MEMBER",
      projectRole: "MEMBER",
    })

    await page.goto("./organizations/1/projects/11")

    await expect(page).toHaveURL(/\/organizations\/1\/projects\/11\/summary$/)
    const projectNav = getProjectNav(page, isMobile)
    await expect(
      projectNav.getByRole("link", { name: "Ustawienia" })
    ).not.toBeVisible()
  })

  test("renders not-found error state for invalid or 404 project IDs", async ({
    page,
  }) => {
    await setupProjectsMocks(page, { projectStatus: 404 })

    await page.goto("./organizations/1/projects/999/summary")
    await expect(
      page.getByRole("heading", { name: "Nie znaleziono projektu" })
    ).toBeVisible()

    await page.goto("./organizations/1/projects/not-a-number/summary")
    await expect(
      page.getByRole("heading", { name: "Nie znaleziono projektu" })
    ).toBeVisible()
  })

  test("manages project settings: renames, enforces read-only current user row, edits/removes another member, and archives", async ({
    page,
    isMobile,
  }) => {
    await setupProjectsMocks(page, {
      organizationRole: "MEMBER",
      projectRole: "ADMIN",
    })

    let projectName = "Web Platform"
    let projectArchived = false
    const patchRequests: Array<{
      url: string
      contentType: string | undefined
      body: unknown
    }> = []
    const deleteRequests: string[] = []

    let projectMembers = [
      {
        "@id": "/core-api/project_members/1",
        id: 1,
        project: "/core-api/projects/11",
        member: {
          "@id": "/core-api/users/10",
          id: 10,
          email: "creator@example.com",
          username: "Creator User",
        },
        role: { value: "CREATOR" },
        isBlocked: false,
        joinedAt: "2026-10-01T10:00:00Z",
      },
      {
        "@id": "/core-api/project_members/2",
        id: 2,
        project: "/core-api/projects/11",
        member: {
          "@id": "/core-api/users/42",
          id: 42,
          email: "john.doe@example.com",
          username: "John Doe",
        },
        role: { value: "ADMIN" },
        isBlocked: false,
        joinedAt: "2026-10-02T10:00:00Z",
      },
      {
        "@id": "/core-api/project_members/3",
        id: 3,
        project: "/core-api/projects/11",
        member: {
          "@id": "/core-api/users/99",
          id: 99,
          email: "alice@example.com",
          username: "Alice Dev",
        },
        role: { value: "DEVELOPER" },
        isBlocked: false,
        joinedAt: "2026-10-03T10:00:00Z",
      },
    ]

    await page.route(/\/core-api\/projects\/11$/, async (route) => {
      if (route.request().method() === "PATCH") {
        const body = route.request().postDataJSON() as {
          name?: string
          isArchived?: boolean
        }
        patchRequests.push({
          url: route.request().url(),
          contentType: route.request().headers()["content-type"],
          body,
        })
        if (typeof body.name === "string") {
          projectName = body.name
        }
        if (typeof body.isArchived === "boolean") {
          projectArchived = body.isArchived
        }
      }

      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": "/core-api/projects/11",
          "@type": "Project",
          id: 11,
          name: projectName,
          organization: "/core-api/organizations/1",
          isArchived: projectArchived,
          projectMembers: projectMembers.map((entry) => entry["@id"]),
        }),
      })
    })

    await page.route(/\/core-api\/project_members\?/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          member: projectMembers,
          totalItems: projectMembers.length,
        }),
      })
    })

    await page.route(/\/core-api\/project_roles\?/, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          member: [
            { "@id": "/core-api/project_roles/1", value: "CREATOR" },
            { "@id": "/core-api/project_roles/2", value: "ADMIN" },
            { "@id": "/core-api/project_roles/3", value: "PRODUCT_OWNER" },
            { "@id": "/core-api/project_roles/4", value: "SCRUM_MASTER" },
            { "@id": "/core-api/project_roles/5", value: "DEVELOPER" },
            { "@id": "/core-api/project_roles/6", value: "VIEWER" },
          ],
          totalItems: 6,
        }),
      })
    })

    await page.route(/\/core-api\/project_members\/3$/, async (route) => {
      if (route.request().method() === "PATCH") {
        const body = route.request().postDataJSON() as { role: string }
        patchRequests.push({
          url: route.request().url(),
          contentType: route.request().headers()["content-type"],
          body,
        })
        projectMembers = projectMembers.map((entry) =>
          entry.id === 3 ? { ...entry, role: { value: "VIEWER" } } : entry
        )
        const updated = projectMembers.find((entry) => entry.id === 3)
        await route.fulfill({
          status: 200,
          contentType: "application/ld+json",
          body: JSON.stringify(updated),
        })
        return
      }

      if (route.request().method() === "DELETE") {
        deleteRequests.push(route.request().url())
        projectMembers = projectMembers.filter((entry) => entry.id !== 3)
        await route.fulfill({ status: 204, body: "" })
        return
      }

      await route.continue()
    })

    await page.goto("./organizations/1/projects/11/summary")
    const projectNav = getProjectNav(page, isMobile)
    await projectNav.getByRole("link", { name: "Ustawienia" }).click()

    await expect(page).toHaveURL(/\/organizations\/1\/projects\/11\/settings$/)
    await expect(
      page.getByRole("heading", { name: "Ustawienia projektu" })
    ).toBeVisible()

    // Rename project
    const nameInput = page.getByLabel("Nazwa projektu")
    await nameInput.fill("Core Web Platform")
    await page.getByRole("button", { name: "Zapisz zmiany" }).click()

    await expect(
      page.getByText("Nazwa projektu została zmieniona")
    ).toBeVisible()
    expect(patchRequests[0]?.contentType).toContain(
      "application/merge-patch+json"
    )
    expect(patchRequests[0]?.body).toEqual({ name: "Core Web Platform" })

    // Switch to Members tab
    await page.getByRole("tab", { name: "Członkowie" }).click()
    await expect(page.getByText("John Doe")).toBeVisible()
    await expect(page.getByText("(Ty)")).toBeVisible()

    // Current user (ADMIN) and CREATOR rows are read-only (no role combobox, no remove button)
    await expect(
      page.getByRole("combobox", { name: "Rola: John Doe" })
    ).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Usuń członka John Doe" })
    ).toHaveCount(0)
    await expect(
      page.getByRole("combobox", { name: "Rola: Creator User" })
    ).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Usuń członka Creator User" })
    ).toHaveCount(0)

    // Another member's role can be updated
    await page.getByRole("combobox", { name: "Rola: Alice Dev" }).click()
    await page.getByRole("option", { name: "Obserwator" }).click()
    await expect(page.getByText("Rola członka została zmieniona")).toBeVisible()
    expect(patchRequests[1]?.contentType).toContain(
      "application/merge-patch+json"
    )
    expect(patchRequests[1]?.body).toEqual({
      role: "/core-api/project_roles/6",
    })

    // Another member can be removed
    await page.getByRole("button", { name: "Usuń członka Alice Dev" }).click()
    await page.getByRole("button", { name: "Usuń", exact: true }).click()
    await expect(page.getByText("Alice Dev")).toHaveCount(0)
    expect(deleteRequests).toHaveLength(1)

    // Switch back to General tab and archive project
    await page.getByRole("tab", { name: "Ogólne" }).click()
    await page.getByRole("button", { name: "Zarchiwizuj projekt" }).click()
    await page.getByRole("button", { name: "Zarchiwizuj", exact: true }).click()

    await expect(page).toHaveURL(/\/organizations\/1\/projects$/)
    expect(patchRequests[2]?.contentType).toContain(
      "application/merge-patch+json"
    )
    expect(patchRequests[2]?.body).toEqual({ isArchived: true })
  })

  test("redirects regular MEMBER away from project settings to project summary", async ({
    page,
  }) => {
    await setupProjectsMocks(page, {
      organizationRole: "MEMBER",
      projectRole: "MEMBER",
    })

    await page.goto("./organizations/1/projects/11/settings")
    await expect(page).toHaveURL(/\/organizations\/1\/projects\/11\/summary$/)
  })
})
