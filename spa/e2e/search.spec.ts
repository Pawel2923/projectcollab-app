import { expect, test, type Page } from "@playwright/test"

test.use({ locale: "en-US" })

const AUTHENTICATED_USER = {
  "@id": "/core-api/users/42",
  "@type": "User",
  id: 42,
  email: "john.doe@example.com",
  username: "John Doe",
  roles: ["ROLE_USER"],
  isVerified: true,
}

const SAMPLE_SEARCH_RESULTS = {
  "@context": "/core-api/contexts/SearchResult",
  "@id": "/core-api/search",
  "@type": "SearchResult",
  issues: [
    {
      id: 101,
      title: "Fix global search shortcut",
      key: "SPA-101",
      type: "BUG",
      projectName: "ProjectCollab SPA",
      projectId: 10,
      organizationId: 1,
    },
  ],
  projects: [
    {
      id: 10,
      name: "ProjectCollab SPA",
      organizationName: "Acme Corp",
      organizationId: 1,
    },
  ],
  organizations: [{ id: 1, name: "Acme Corp" }],
  chats: [
    {
      id: 55,
      name: "Frontend Team",
      organizationId: 1,
      organizationName: "Acme Corp",
    },
  ],
  users: [
    {
      id: 7,
      email: "alice@example.com",
      username: "alice",
    },
  ],
}

async function setupSearchMocks(
  page: Page,
  options: { failFirstSearch?: boolean } = {}
) {
  let shouldFailSearch = Boolean(options.failFirstSearch)

  await page.route("**/.well-known/mercure*", async (route) => {
    await route.abort()
  })

  await page.route("**/core-api/auth/refresh", async (route) => {
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ message: "No refresh token" }),
    })
  })

  await page.route("**/core-api/users/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify(AUTHENTICATED_USER),
    })
  })

  await page.route(/\/core-api\/organization_members\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [],
        totalItems: 0,
      }),
    })
  })

  await page.route("**/core-api/organizations*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        "@context": "/core-api/contexts/Organization",
        "@id": "/core-api/organizations",
        "@type": "Collection",
        member: [{ id: 1, name: "Acme Corp" }],
        totalItems: 1,
      }),
    })
  })

  await page.route("**/core-api/search**", async (route) => {
    const url = new URL(route.request().url())
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase()

    if (shouldFailSearch) {
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ message: "Search backend unavailable" }),
      })
      return
    }

    if (q === "empty") {
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          issues: [],
          projects: [],
          organizations: [],
          chats: [],
          users: [],
        }),
      })
      return
    }

    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify(SAMPLE_SEARCH_RESULTS),
    })
  })

  return {
    setShouldFailSearch: (value: boolean) => {
      shouldFailSearch = value
    },
  }
}

test.describe("Global Search", () => {
  test("opens command dialog with Ctrl+K, shows results, and navigates to /search", async ({
    page,
  }) => {
    await setupSearchMocks(page)
    await page.goto("/organizations")

    const trigger = page
      .getByRole("button", { name: "Open global search" })
      .first()
    await expect(trigger).toBeVisible()

    await page.keyboard.press("Control+k")
    const dialogInput = page.getByRole("combobox", {
      name: "Type a command or search...",
    })
    await expect(dialogInput).toBeVisible()

    await dialogInput.fill("acme")

    await expect(
      page.getByRole("option", { name: /SPA-101 - Fix global search shortcut/ })
    ).toBeVisible()
    await expect(
      page.getByRole("option", { name: /ProjectCollab SPA Acme Corp/ })
    ).toBeVisible()
    await expect(
      page.getByRole("option", { name: "Acme Corp", exact: true })
    ).toBeVisible()
    await expect(
      page.getByRole("option", { name: /Frontend Team/ })
    ).toBeVisible()
    await expect(page.getByRole("option", { name: /alice/ })).toBeVisible()

    await page
      .getByRole("option", { name: 'See all results for "acme"' })
      .click()

    await expect(page).toHaveURL(/\/search\?q=acme/)
    await expect(page.getByText('Results for "acme"')).toBeVisible()
    await expect(page.getByRole("heading", { name: "Issues" })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Users" })).toBeVisible()
    await expect(
      page.locator("#main-content").getByText("alice@example.com")
    ).toBeVisible()
  })

  test("handles empty state and error retry on /search", async ({ page }) => {
    const mocks = await setupSearchMocks(page, { failFirstSearch: true })
    await page.goto("/search?q=acme")

    await expect(
      page.getByText("Could not load search results. Please try again.")
    ).toBeVisible()
    mocks.setShouldFailSearch(false)
    await page.getByRole("button", { name: "Retry" }).click()
    await expect(page.getByText("Fix global search shortcut")).toBeVisible()

    const pageInput = page.getByRole("searchbox", { name: "Search query" })
    await pageInput.fill("empty")
    await pageInput.press("Enter")

    await expect(page).toHaveURL(/\/search\?q=empty/)
    await expect(page.getByText("No results.")).toBeVisible()
  })
})
