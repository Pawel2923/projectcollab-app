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

interface MockInvitationRecord {
  id: number
  organizationId: number
  code: string
  createdAt: string
  expiresAt: string | null
  maxUses: number | null
  usesCount: number
  isRevoked: boolean
}

interface SetupMocksOptions {
  authenticated?: boolean
  organizations?: MockOrganizationRecord[]
  membersByOrg?: Record<number, MockMemberRecord[]>
  invitationsByOrg?: Record<number, MockInvitationRecord[]>
  previewableOrg?: {
    code: string
    organizationId: number
    organizationName: string
    status?: "valid" | "expired" | "revoked" | "max_uses_reached"
    alreadyMember?: boolean
    isBlocked?: boolean
  }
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
          joinedAt: "2026-10-01T10:00:00Z",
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
          joinedAt: "2026-10-01T10:00:00Z",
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
          joinedAt: "2026-10-01T10:00:00Z",
        },
      ],
    },
    invitationsByOrg: initialInvitations = {},
    previewableOrg = {
      code: "K7M4P9Q2R8W3",
      organizationId: 50,
      organizationName: "External Labs",
      status: "valid",
      alreadyMember: false,
      isBlocked: false,
    },
    listOrganizationsFailCount = 0,
  } = options

  let organizations = [...initialOrgs]
  const membersByOrg: Record<number, MockMemberRecord[]> = { ...initialMembers }
  const invitationsByOrg: Record<number, MockInvitationRecord[]> = {
    ...initialInvitations,
  }
  let nextOrgId = 100
  let nextMemberId = 500
  let nextInvitationId = 700
  let listFailuresRemaining = listOrganizationsFailCount

  const createdPayloads: Array<{ name: string }> = []
  const createdInvitationPayloads: Array<{
    organizationId: number
    expiresInHours: number | null
    maxUses: number | null
  }> = []
  const acceptedInvitationCodes: string[] = []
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
        joinedAt: "2026-10-05T10:00:00Z",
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

  await page.route(/\/core-api\/organization_invitations\?/, async (route) => {
    const requestUrl = new URL(route.request().url())
    const orgId = Number.parseInt(
      requestUrl.searchParams.get("organizationId") || "0",
      10
    )
    const items = (invitationsByOrg[orgId] ?? []).filter(
      (inv) => !inv.isRevoked
    )

    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: items,
        totalItems: items.length,
      }),
    })
  })

  await page.route(
    "**/core-api/organization_invitations/preview/*",
    async (route) => {
      const url = route.request().url()
      const code = url.split("/preview/")[1]?.toUpperCase() ?? ""

      if (code !== previewableOrg.code) {
        await route.fulfill({
          status: 404,
          contentType: "application/ld+json",
          body: JSON.stringify({ message: "Invitation not found" }),
        })
        return
      }

      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          code: previewableOrg.code,
          organizationId: previewableOrg.organizationId,
          organizationName: previewableOrg.organizationName,
          status: previewableOrg.status ?? "valid",
          alreadyMember: previewableOrg.alreadyMember ?? false,
          isBlocked: previewableOrg.isBlocked ?? false,
          expiresAt: null,
        }),
      })
    }
  )

  await page.route(
    "**/core-api/organization_invitations/accept",
    async (route) => {
      const body = route.request().postDataJSON() as { code: string }
      acceptedInvitationCodes.push(body.code)

      organizations = [
        ...organizations,
        {
          id: previewableOrg.organizationId,
          name: previewableOrg.organizationName,
        },
      ]

      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          organizationId: previewableOrg.organizationId,
          organizationName: previewableOrg.organizationName,
          membershipId: nextMemberId++,
        }),
      })
    }
  )

  await page.route(
    /\/core-api\/organization_invitations\/\d+$/,
    async (route) => {
      if (route.request().method() === "DELETE") {
        const match = route
          .request()
          .url()
          .match(/\/organization_invitations\/(\d+)/)
        const invId = match?.[1] ? Number.parseInt(match[1], 10) : 0
        for (const orgId of Object.keys(invitationsByOrg)) {
          const numOrgId = Number(orgId)
          invitationsByOrg[numOrgId] = (invitationsByOrg[numOrgId] ?? []).map(
            (inv) => (inv.id === invId ? { ...inv, isRevoked: true } : inv)
          )
        }
        await route.fulfill({ status: 204 })
        return
      }
      await route.continue()
    }
  )

  await page.route("**/core-api/organization_invitations", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue()
      return
    }

    const body = route.request().postDataJSON() as {
      organizationId: number
      expiresInHours: number | null
      maxUses: number | null
    }
    createdInvitationPayloads.push(body)

    const created: MockInvitationRecord = {
      id: nextInvitationId++,
      organizationId: body.organizationId,
      code: "W9R8Q2P9M4K7",
      createdAt: "2026-11-28T12:00:00Z",
      expiresAt: body.expiresInHours ? "2026-12-05T12:00:00Z" : null,
      maxUses: body.maxUses,
      usesCount: 0,
      isRevoked: false,
    }
    invitationsByOrg[body.organizationId] = [
      created,
      ...(invitationsByOrg[body.organizationId] ?? []),
    ]

    await route.fulfill({
      status: 201,
      contentType: "application/ld+json",
      body: JSON.stringify(created),
    })
  })

  return {
    createdPayloads,
    createdInvitationPayloads,
    acceptedInvitationCodes,
    archivedRequests,
  }
}

test.describe("Organizations Page", () => {
  test("redirects unauthenticated users to /signin", async ({ page }) => {
    await setupOrganizationsMocks(page, { authenticated: false })

    await page.goto("./organizations")

    await expect(page).toHaveURL(/\/signin\?redirectUrl=%2Forganizations/)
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
    ).toHaveAttribute("href", "/organizations/1/overview")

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
          joinedAt: "2026-10-01T10:00:00Z",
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

    await expect(page).toHaveURL(/\/organizations\?page=2/)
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
      "/organizations/1/members"
    )
    await expect(
      page.getByRole("menuitem", { name: "Usuń organizację" })
    ).toBeVisible()

    await page.keyboard.press("Escape")

    // Regular MEMBER organization hides management actions menu completely
    await expect(
      page.getByRole("button", { name: "Akcje dla organizacji Design Guild" })
    ).toHaveCount(0)
  })

  test("generates and revokes privacy-preserving invitation codes and joins via code preview", async ({
    page,
  }) => {
    const mocks = await setupOrganizationsMocks(page)

    await page.goto("./organizations")

    await page
      .getByRole("button", { name: "Akcje dla organizacji Acme Engineering" })
      .click()
    await page.getByRole("menuitem", { name: "Zaproś członka" }).click()

    await expect(
      page.getByRole("heading", { name: "Zaproś członków do organizacji" })
    ).toBeVisible()

    await page.getByRole("button", { name: "Wygeneruj zaproszenie" }).click()
    await expect(page.getByText("W9R8-Q2P9-M4K7").first()).toBeVisible()
    expect(mocks.createdInvitationPayloads).toEqual([
      {
        organizationId: 1,
        expiresInHours: 168,
        maxUses: null,
      },
    ])

    await page
      .getByRole("button", { name: "Unieważnij zaproszenie W9R8-Q2P9-M4K7" })
      .click()
    await expect(
      page.getByText(
        "Brak aktywnych zaproszeń. Wygeneruj nowe powyżej, aby zaprosić członków."
      )
    ).toBeVisible()

    await page.getByRole("button", { name: "Gotowe" }).click()

    // Join external organization by entering hyphenated code on /organizations
    await page.locator("#organization-invite-code").fill("k7m4-p9q2-r8w3")
    await page.getByRole("button", { name: "Dalej" }).click()

    await expect(page).toHaveURL(/\/organizations\/join\/K7M4P9Q2R8W3$/)
    await expect(page.getByText("External Labs")).toBeVisible()
    await page.getByRole("button", { name: "Dołącz do organizacji" }).click()

    await expect
      .poll(() => mocks.acceptedInvitationCodes)
      .toEqual(["K7M4P9Q2R8W3"])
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
