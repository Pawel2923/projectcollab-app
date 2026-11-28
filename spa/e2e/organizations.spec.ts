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

interface MockOrganizationRecord {
  id: number
  name: string
}

interface MockMemberRecord {
  id: number
  organizationId: number
  member: {
    "@id": string
    id: number
    email: string
    username?: string
  }
  role: "CREATOR" | "ADMIN" | "MEMBER"
  isBlocked: boolean
  joinedAt: string
}

interface MockUserRecord {
  id: number
  email: string
  username?: string
}

interface SetupMocksOptions {
  authenticated?: boolean
  organizations?: MockOrganizationRecord[]
  membersByOrg?: Record<number, MockMemberRecord[]>
  users?: MockUserRecord[]
  listOrganizationsFailCount?: number
}

async function setupOrganizationsMocks(
  page: Page,
  options: SetupMocksOptions = {}
) {
  const {
    authenticated = true,
    organizations: initialOrgs = [
      { id: 1, name: "Acme Engineering" },
      { id: 2, name: "Design Guild" },
    ],
    membersByOrg: initialMembers = {
      1: [
        {
          id: 101,
          organizationId: 1,
          member: {
            "@id": "/core-api/users/42",
            id: 42,
            email: "john.doe@example.com",
            username: "John Doe",
          },
          role: "CREATOR",
          isBlocked: false,
          joinedAt: "2026-10-01T10:00:00+00:00",
        },
      ],
      2: [
        {
          id: 102,
          organizationId: 2,
          member: {
            "@id": "/core-api/users/42",
            id: 42,
            email: "john.doe@example.com",
            username: "John Doe",
          },
          role: "MEMBER",
          isBlocked: false,
          joinedAt: "2026-10-01T10:00:00+00:00",
        },
        {
          id: 103,
          organizationId: 2,
          member: {
            "@id": "/core-api/users/7",
            id: 7,
            email: "owner@example.com",
            username: "Owner",
          },
          role: "CREATOR",
          isBlocked: false,
          joinedAt: "2026-10-01T10:00:00+00:00",
        },
      ],
    },
    users = [
      { id: 42, email: "john.doe@example.com", username: "John Doe" },
      { id: 7, email: "owner@example.com", username: "Owner" },
      { id: 99, email: "alice@example.com", username: "Alice Smith" },
    ],
    listOrganizationsFailCount = 0,
  } = options

  let organizations = [...initialOrgs]
  const membersByOrg: Record<number, MockMemberRecord[]> = { ...initialMembers }
  let nextOrgId = 100
  let nextMemberId = 500
  let listFailuresRemaining = listOrganizationsFailCount

  const createdPayloads: Array<{ name: string }> = []
  const invitedPayloads: Array<{ organization: string; member: string }> = []
  const archivedRequests: Array<{
    url: string
    contentType: string | undefined
    body: unknown
  }> = []

  await page.route("**/.well-known/mercure*", async (route) => {
    await route.abort()
  })

  await page.route("**/core-api/users/me", async (route) => {
    if (!authenticated) {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ message: "Unauthorized" }),
      })
      return
    }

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

  await page.route(/\/core-api\/organizations\?/, async (route) => {
    if (listFailuresRemaining > 0) {
      listFailuresRemaining -= 1
      await route.fulfill({
        status: 500,
        contentType: "application/ld+json",
        body: JSON.stringify({ message: "Internal Server Error" }),
      })
      return
    }

    const requestUrl = new URL(route.request().url())
    const pageParam = Number.parseInt(
      requestUrl.searchParams.get("page") || "1",
      10
    )
    const itemsPerPageParam = Number.parseInt(
      requestUrl.searchParams.get("itemsPerPage") || "12",
      10
    )
    const start = (pageParam - 1) * itemsPerPageParam
    const paged = organizations.slice(start, start + itemsPerPageParam)

    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        "@context": "/core-api/contexts/Organization",
        "@id": "/core-api/organizations",
        "@type": "Collection",
        member: paged.map((org) => ({
          "@id": `/core-api/organizations/${org.id}`,
          "@type": "Organization",
          id: org.id,
          name: org.name,
        })),
        totalItems: organizations.length,
      }),
    })
  })

  await page.route("**/core-api/organizations", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue()
      return
    }

    const body = route.request().postDataJSON() as { name: string }
    createdPayloads.push(body)

    const newOrg: MockOrganizationRecord = {
      id: nextOrgId++,
      name: body.name,
    }
    organizations = [...organizations, newOrg]
    membersByOrg[newOrg.id] = [
      {
        id: nextMemberId++,
        organizationId: newOrg.id,
        member: {
          "@id": "/core-api/users/42",
          id: 42,
          email: "john.doe@example.com",
          username: "John Doe",
        },
        role: "CREATOR",
        isBlocked: false,
        joinedAt: "2026-10-05T10:00:00+00:00",
      },
    ]

    await route.fulfill({
      status: 201,
      contentType: "application/ld+json",
      body: JSON.stringify({
        "@id": `/core-api/organizations/${newOrg.id}`,
        "@type": "Organization",
        id: newOrg.id,
        name: newOrg.name,
      }),
    })
  })

  await page.route("**/core-api/organizations/*", async (route) => {
    if (route.request().method() !== "PATCH") {
      await route.continue()
      return
    }

    const url = route.request().url()
    const match = url.match(/\/organizations\/(\d+)/)
    const orgId = match?.[1] ? Number.parseInt(match[1], 10) : 0
    const body = route.request().postDataJSON() as { isArchived?: boolean }

    archivedRequests.push({
      url,
      contentType: route.request().headers()["content-type"],
      body,
    })

    if (body.isArchived) {
      organizations = organizations.filter((org) => org.id !== orgId)
    }

    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        "@id": `/core-api/organizations/${orgId}`,
        id: orgId,
        name: "Archived",
      }),
    })
  })

  await page.route(/\/core-api\/organization_members\?/, async (route) => {
    const requestUrl = new URL(route.request().url())
    const orgId = Number.parseInt(
      requestUrl.searchParams.get("organizationId") || "0",
      10
    )
    const members = membersByOrg[orgId] ?? []

    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: members.map((entry) => ({
          "@id": `/core-api/organization_members/${entry.id}`,
          id: entry.id,
          organization: `/core-api/organizations/${entry.organizationId}`,
          member: entry.member,
          role: { value: entry.role },
          isBlocked: entry.isBlocked,
          joinedAt: entry.joinedAt,
        })),
        totalItems: members.length,
      }),
    })
  })

  await page.route("**/core-api/organization_members", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue()
      return
    }

    const body = route.request().postDataJSON() as {
      organization: string
      member: string
    }
    invitedPayloads.push(body)

    const orgIdMatch = body.organization.match(/\/(\d+)$/)
    const userIdMatch = body.member.match(/\/(\d+)$/)
    const orgId = orgIdMatch?.[1] ? Number.parseInt(orgIdMatch[1], 10) : 0
    const userId = userIdMatch?.[1] ? Number.parseInt(userIdMatch[1], 10) : 0
    const invitedUser = users.find((u) => u.id === userId)

    const newMember: MockMemberRecord = {
      id: nextMemberId++,
      organizationId: orgId,
      member: {
        "@id": `/core-api/users/${userId}`,
        id: userId,
        email: invitedUser?.email ?? "invited@example.com",
        username: invitedUser?.username,
      },
      role: "MEMBER",
      isBlocked: false,
      joinedAt: "2026-10-06T10:00:00+00:00",
    }

    membersByOrg[orgId] = [...(membersByOrg[orgId] ?? []), newMember]

    await route.fulfill({
      status: 201,
      contentType: "application/ld+json",
      body: JSON.stringify({
        "@id": `/core-api/organization_members/${newMember.id}`,
        id: newMember.id,
        organization: `/core-api/organizations/${orgId}`,
        member: newMember.member,
        role: { value: "MEMBER" },
        isBlocked: false,
        joinedAt: newMember.joinedAt,
      }),
    })
  })

  await page.route(/\/core-api\/users\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: users.map((u) => ({
          "@id": `/core-api/users/${u.id}`,
          id: u.id,
          email: u.email,
          username: u.username,
        })),
        totalItems: users.length,
      }),
    })
  })

  return {
    createdPayloads,
    invitedPayloads,
    archivedRequests,
  }
}

test.describe("Organizations Page", () => {
  test("redirects unauthenticated users to /spa/signin", async ({ page }) => {
    await setupOrganizationsMocks(page, { authenticated: false })

    await page.goto("./organizations")

    await expect(page).toHaveURL(/\/spa\/signin\?redirectUrl=%2Forganizations/)
  })

  test("renders authenticated header, organization cards, member counts, and SPA overview links", async ({
    page,
  }) => {
    await setupOrganizationsMocks(page)

    await page.goto("./organizations")

    await expect(
      page.getByRole("heading", { name: "Organizacje" })
    ).toBeVisible()
    await expect(
      page.getByRole("link", { name: "ProjectCollab" })
    ).toBeVisible()

    await expect(page.getByText("Acme Engineering")).toBeVisible()
    await expect(page.getByText("1 członek")).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Otwórz organizację Acme Engineering" })
    ).toHaveAttribute("href", "/spa/organizations/1/overview")

    await expect(page.getByText("Design Guild")).toBeVisible()
    await expect(page.getByText("2 członków")).toBeVisible()
  })

  test("filters organizations by search input and renders empty search message", async ({
    page,
  }) => {
    await setupOrganizationsMocks(page)

    await page.goto("./organizations")
    await expect(page.getByText("Acme Engineering")).toBeVisible()

    const searchInput = page.getByPlaceholder("Szukaj organizacji...")
    await searchInput.fill("Design")

    await expect(page.getByText("Design Guild")).toBeVisible()
    await expect(page.getByText("Acme Engineering")).not.toBeVisible()

    await searchInput.fill("Nonexistent")
    await expect(
      page.getByText('Nie znaleziono organizacji pasujących do "Nonexistent"')
    ).toBeVisible()
  })

  test("paginates organizations across pages via URL search parameter", async ({
    page,
  }) => {
    const manyOrgs = Array.from({ length: 14 }, (_, index) => ({
      id: index + 1,
      name: `Org ${index + 1}`,
    }))
    const membersByOrg: Record<number, MockMemberRecord[]> = {}
    for (const org of manyOrgs) {
      membersByOrg[org.id] = [
        {
          id: org.id,
          organizationId: org.id,
          member: {
            "@id": "/core-api/users/42",
            id: 42,
            email: "john.doe@example.com",
            username: "John Doe",
          },
          role: "MEMBER",
          isBlocked: false,
          joinedAt: "2026-10-01T10:00:00+00:00",
        },
      ]
    }

    await setupOrganizationsMocks(page, {
      organizations: manyOrgs,
      membersByOrg,
    })

    await page.goto("./organizations")

    await expect(page.getByText("Strona 1 z 2")).toBeVisible()
    await expect(page.getByText("Org 1", { exact: true })).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Poprzednia" })
    ).toBeDisabled()

    await page.getByRole("button", { name: "Następna" }).click()

    await expect(page).toHaveURL(/\/spa\/organizations\?page=2/)
    await expect(page.getByText("Strona 2 z 2")).toBeVisible()
    await expect(page.getByText("Org 13", { exact: true })).toBeVisible()
    await expect(page.getByRole("button", { name: "Następna" })).toBeDisabled()
  })

  test("validates and creates a new organization", async ({ page }) => {
    const mocks = await setupOrganizationsMocks(page)

    await page.goto("./organizations")

    await page.getByRole("button", { name: "Utwórz organizację" }).click()
    await expect(
      page.getByText("Nazwa organizacji jest wymagana")
    ).toBeVisible()

    await page.locator("#organization-name").fill("Platform Core")
    await page.getByRole("button", { name: "Utwórz organizację" }).click()

    await expect(
      page.getByText("Organizacja została pomyślnie utworzona!")
    ).toBeVisible()
    await expect(page.getByText("Platform Core")).toBeVisible()
    expect(mocks.createdPayloads).toEqual([{ name: "Platform Core" }])
  })

  test("enforces role-based actions in card menu", async ({ page }) => {
    await setupOrganizationsMocks(page)

    await page.goto("./organizations")

    // CREATOR organization menu shows Invite, Manage members, and Delete
    await page
      .getByRole("button", { name: "Akcje dla organizacji Acme Engineering" })
      .click()

    await expect(
      page.getByRole("menuitem", { name: "Zaproś członka" })
    ).toBeVisible()
    const manageMembersItem = page.getByRole("menuitem", {
      name: "Zarządzaj członkami",
    })
    await expect(manageMembersItem).toBeVisible()
    await expect(manageMembersItem).toHaveAttribute(
      "href",
      "/spa/organizations/1/members"
    )
    await expect(
      page.getByRole("menuitem", { name: "Usuń organizację" })
    ).toBeVisible()

    await page.keyboard.press("Escape")

    // MEMBER organization menu shows only Invite
    await page
      .getByRole("button", { name: "Akcje dla organizacji Design Guild" })
      .click()

    await expect(
      page.getByRole("menuitem", { name: "Zaproś członka" })
    ).toBeVisible()
    await expect(
      page.getByRole("menuitem", { name: "Zarządzaj członkami" })
    ).not.toBeVisible()
    await expect(
      page.getByRole("menuitem", { name: "Usuń organizację" })
    ).not.toBeVisible()
  })

  test("invites a new member to an organization and updates member count", async ({
    page,
  }) => {
    const mocks = await setupOrganizationsMocks(page)

    await page.goto("./organizations")
    await expect(page.getByText("1 członek")).toBeVisible()

    await page
      .getByRole("button", { name: "Akcje dla organizacji Acme Engineering" })
      .click()
    await page.getByRole("menuitem", { name: "Zaproś członka" }).click()

    await expect(
      page.getByRole("heading", { name: "Zaproś członka do organizacji" })
    ).toBeVisible()

    // Alice Smith is available; John Doe is already a member so excluded
    await expect(
      page.getByRole("button", { name: /Alice Smith/i })
    ).toBeVisible()
    await page.getByRole("button", { name: /Alice Smith/i }).click()
    await page.getByRole("button", { name: "Zaproś", exact: true }).click()

    await expect(
      page.getByText("Alice Smith został dodany do organizacji.")
    ).toBeVisible()
    expect(mocks.invitedPayloads).toEqual([
      {
        organization: "/core-api/organizations/1",
        member: "/core-api/users/99",
      },
    ])
  })

  test("archives an organization via delete confirmation dialog", async ({
    page,
  }) => {
    const mocks = await setupOrganizationsMocks(page)

    await page.goto("./organizations")
    await expect(page.getByText("Acme Engineering")).toBeVisible()

    await page
      .getByRole("button", { name: "Akcje dla organizacji Acme Engineering" })
      .click()
    await page.getByRole("menuitem", { name: "Usuń organizację" }).click()

    await expect(
      page.getByRole("heading", { name: "Usuń organizację" })
    ).toBeVisible()
    await page.getByRole("button", { name: "Usuń", exact: true }).click()

    await expect(page.getByText("Organizacja została usunięta.")).toBeVisible()
    await expect(page.getByText("Acme Engineering")).not.toBeVisible()

    expect(mocks.archivedRequests).toHaveLength(1)
    expect(mocks.archivedRequests[0]?.contentType).toContain(
      "application/merge-patch+json"
    )
    expect(mocks.archivedRequests[0]?.body).toEqual({ isArchived: true })
  })

  test("renders error state and retries loading organizations", async ({
    page,
  }) => {
    await setupOrganizationsMocks(page, {
      listOrganizationsFailCount: 2,
    })

    await page.goto("./organizations")

    await expect(
      page.getByRole("heading", { name: "Błąd ładowania organizacji" })
    ).toBeVisible()

    await page.getByRole("button", { name: "Spróbuj ponownie" }).click()

    await expect(page.getByText("Acme Engineering")).toBeVisible()
  })
})
