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

interface MockProjectRecord {
  id: number
  name: string
  projectMembers: string[]
}

interface MockChatRecord {
  id: number
  name: string
  type: "general" | "direct" | "group"
  lastMessageAt?: string
}

interface SetupDetailsMocksOptions {
  organization?: { id: number; name: string }
  organizationStatus?: number
  members?: MockMemberRecord[]
  projects?: MockProjectRecord[]
  totalProjects?: number
  chats?: MockChatRecord[]
  users?: Array<{ id: number; email: string; username?: string }>
}

async function setupOrganizationDetailsMocks(
  page: Page,
  options: SetupDetailsMocksOptions = {}
) {
  let organization = options.organization ?? {
    id: 1,
    name: "Acme Engineering",
  }
  const organizationStatus = options.organizationStatus ?? 200
  let members: MockMemberRecord[] = options.members ?? [
    {
      id: 101,
      organizationId: organization.id,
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
    {
      id: 102,
      organizationId: organization.id,
      member: {
        "@id": "/core-api/users/7",
        id: 7,
        email: "bob@example.com",
        username: "Bob Builder",
      },
      role: "MEMBER",
      isBlocked: false,
      joinedAt: "2026-10-02T11:30:00+00:00",
    },
    {
      id: 103,
      organizationId: organization.id,
      member: {
        "@id": "/core-api/users/8",
        id: 8,
        email: "carol@example.com",
        username: "Carol Danvers",
      },
      role: "ADMIN",
      isBlocked: false,
      joinedAt: "2026-10-03T12:15:00+00:00",
    },
  ]
  const projects: MockProjectRecord[] = options.projects ?? [
    {
      id: 11,
      name: "Web Platform",
      projectMembers: [
        "/core-api/project_members/1",
        "/core-api/project_members/2",
      ],
    },
    {
      id: 12,
      name: "Mobile App",
      projectMembers: ["/core-api/project_members/3"],
    },
  ]
  const totalProjects = options.totalProjects ?? projects.length
  const chats: MockChatRecord[] = options.chats ?? [
    {
      id: 21,
      name: "General",
      type: "general",
      lastMessageAt: "2026-11-28T10:00:00+00:00",
    },
    {
      id: 22,
      name: "Core Devs",
      type: "group",
    },
  ]
  const users = options.users ?? [
    { id: 42, email: "john.doe@example.com", username: "John Doe" },
    { id: 7, email: "bob@example.com", username: "Bob Builder" },
    { id: 8, email: "carol@example.com", username: "Carol Danvers" },
    { id: 99, email: "alice@example.com", username: "Alice Smith" },
  ]

  const renameRequests: Array<{
    contentType: string | undefined
    body: unknown
  }> = []
  const rolePatchRequests: Array<{
    url: string
    contentType: string | undefined
    body: unknown
  }> = []
  const deletedMemberIds: number[] = []
  const archivedOrgIds: number[] = []
  let nextMemberId = 500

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

  await page.route(/\/core-api\/organizations\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: archivedOrgIds.includes(organization.id)
          ? []
          : [
              {
                "@id": `/core-api/organizations/${organization.id}`,
                id: organization.id,
                name: organization.name,
              },
            ],
        totalItems: archivedOrgIds.includes(organization.id) ? 0 : 1,
      }),
    })
  })

  await page.route("**/core-api/organizations/*", async (route) => {
    const method = route.request().method()

    if (method === "GET") {
      if (organizationStatus !== 200) {
        await route.fulfill({
          status: organizationStatus,
          contentType: "application/ld+json",
          body: JSON.stringify({ message: "Error" }),
        })
        return
      }

      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": `/core-api/organizations/${organization.id}`,
          "@type": "Organization",
          id: organization.id,
          name: organization.name,
        }),
      })
      return
    }

    if (method === "PATCH") {
      const body = route.request().postDataJSON() as {
        name?: string
        isArchived?: boolean
      }

      if (body.isArchived) {
        archivedOrgIds.push(organization.id)
      }
      if (typeof body.name === "string") {
        renameRequests.push({
          contentType: route.request().headers()["content-type"],
          body,
        })
        organization = { ...organization, name: body.name }
      }

      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": `/core-api/organizations/${organization.id}`,
          id: organization.id,
          name: organization.name,
        }),
      })
      return
    }

    await route.continue()
  })

  await page.route(/\/core-api\/projects\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: projects.map((project) => ({
          "@id": `/core-api/projects/${project.id}`,
          id: project.id,
          name: project.name,
          projectMembers: project.projectMembers,
        })),
        totalItems: totalProjects,
      }),
    })
  })

  await page.route(/\/core-api\/chats\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: chats.map((chat) => ({
          "@id": `/core-api/chats/${chat.id}`,
          id: chat.id,
          name: chat.name,
          type: chat.type,
          lastMessageAt: chat.lastMessageAt ?? null,
        })),
        totalItems: chats.length,
      }),
    })
  })

  await page.route(/\/core-api\/organization_roles\?/, async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [
          { "@id": "/core-api/organization_roles/1", id: 1, value: "CREATOR" },
          { "@id": "/core-api/organization_roles/2", id: 2, value: "ADMIN" },
          { "@id": "/core-api/organization_roles/3", id: 3, value: "MEMBER" },
        ],
        totalItems: 3,
      }),
    })
  })

  await page.route(/\/core-api\/organization_members\?/, async (route) => {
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
    const userIdMatch = body.member.match(/\/(\d+)$/)
    const userId = userIdMatch?.[1] ? Number.parseInt(userIdMatch[1], 10) : 0
    const invitedUser = users.find((u) => u.id === userId)
    const newMember: MockMemberRecord = {
      id: nextMemberId++,
      organizationId: organization.id,
      member: {
        "@id": `/core-api/users/${userId}`,
        id: userId,
        email: invitedUser?.email ?? "invited@example.com",
        username: invitedUser?.username,
      },
      role: "MEMBER",
      isBlocked: false,
      joinedAt: "2026-11-28T11:00:00+00:00",
    }
    members = [...members, newMember]

    await route.fulfill({
      status: 201,
      contentType: "application/ld+json",
      body: JSON.stringify({
        "@id": `/core-api/organization_members/${newMember.id}`,
        id: newMember.id,
        organization: `/core-api/organizations/${organization.id}`,
        member: newMember.member,
        role: { value: "MEMBER" },
        isBlocked: false,
        joinedAt: newMember.joinedAt,
      }),
    })
  })

  await page.route("**/core-api/organization_members/*", async (route) => {
    const method = route.request().method()
    const url = route.request().url()
    const match = url.match(/\/organization_members\/(\d+)/)
    const memberId = match?.[1] ? Number.parseInt(match[1], 10) : 0

    if (method === "PATCH") {
      const body = route.request().postDataJSON() as { role: string }
      rolePatchRequests.push({
        url,
        contentType: route.request().headers()["content-type"],
        body,
      })

      const roleValue = body.role.endsWith("/2") ? "ADMIN" : "MEMBER"
      members = members.map((entry) =>
        entry.id === memberId ? { ...entry, role: roleValue } : entry
      )
      const updated = members.find((entry) => entry.id === memberId)

      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": `/core-api/organization_members/${memberId}`,
          id: memberId,
          organization: `/core-api/organizations/${organization.id}`,
          member: updated?.member,
          role: { value: roleValue },
          isBlocked: false,
          joinedAt: updated?.joinedAt ?? "2026-10-02T11:30:00+00:00",
        }),
      })
      return
    }

    if (method === "DELETE") {
      deletedMemberIds.push(memberId)
      members = members.filter((entry) => entry.id !== memberId)
      await route.fulfill({ status: 204 })
      return
    }

    await route.continue()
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
    renameRequests,
    rolePatchRequests,
    deletedMemberIds,
    archivedOrgIds,
  }
}

function getOrgNav(page: Page, isMobile: boolean) {
  return page.locator(
    isMobile
      ? "nav[aria-label='Nawigacja organizacji']"
      : "aside[aria-label='Nawigacja organizacji']"
  )
}

test.describe("Organization Details Page", () => {
  test("redirects /organizations/1 to /organizations/1/overview and displays overview stats, projects, and chats", async ({
    page,
    isMobile,
  }) => {
    await setupOrganizationDetailsMocks(page)

    await page.goto("./organizations/1")

    await expect(page).toHaveURL(/\/spa\/organizations\/1\/overview$/)
    await expect(page.getByRole("heading", { name: "Przegląd" })).toBeVisible()

    // Organization nav shows organization name, acronym, and navigation links
    const orgNav = getOrgNav(page, isMobile)
    await expect(orgNav.getByText("Acme Engineering")).toBeVisible()
    await expect(orgNav.getByText("AE", { exact: true })).toBeVisible()
    await expect(
      orgNav.getByRole("link", { name: "Projekty" })
    ).toHaveAttribute("href", "/organizations/1/projects")
    await expect(orgNav.getByRole("link", { name: "Członkowie" })).toBeVisible()
    await expect(orgNav.getByRole("link", { name: "Ustawienia" })).toBeVisible()

    // Recent projects and chats rendered with legacy hrefs
    await expect(page.getByText("Web Platform")).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Otwórz projekt Web Platform" })
    ).toHaveAttribute("href", "/organizations/1/projects/11/summary")

    await expect(page.getByText("General")).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Otwórz czat General" })
    ).toHaveAttribute("href", "/organizations/1/chats/21")
  })

  test("persists sidebar collapse state across reloads", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Desktop collapsible sidebar is hidden on mobile")
    await setupOrganizationDetailsMocks(page)

    await page.goto("./organizations/1/overview")

    const sidebar = page.locator("aside[aria-label='Nawigacja organizacji']")
    await expect(sidebar).toHaveAttribute("data-expanded", "true")

    await page.getByRole("button", { name: "Zwiń pasek boczny" }).click()
    await expect(sidebar).toHaveAttribute("data-expanded", "false")

    await page.reload()
    await expect(sidebar).toHaveAttribute("data-expanded", "false")

    await page.getByRole("button", { name: "Rozwiń pasek boczny" }).click()
    await expect(sidebar).toHaveAttribute("data-expanded", "true")
  })

  test("hides Members and Settings from sidebar and redirects regular MEMBER to overview", async ({
    page,
    isMobile,
  }) => {
    await setupOrganizationDetailsMocks(page, {
      members: [
        {
          id: 101,
          organizationId: 1,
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
          id: 102,
          organizationId: 1,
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
    })

    await page.goto("./organizations/1/members")

    await expect(page).toHaveURL(/\/spa\/organizations\/1\/overview$/)
    const orgNav = getOrgNav(page, isMobile)
    await expect(
      orgNav.getByRole("link", { name: "Członkowie" })
    ).not.toBeVisible()
    await expect(
      orgNav.getByRole("link", { name: "Ustawienia" })
    ).not.toBeVisible()
  })

  test("manages organization members: updates role, bulk updates roles, invites, and removes a member", async ({
    page,
  }) => {
    const mocks = await setupOrganizationDetailsMocks(page)

    await page.goto("./organizations/1/members")

    await expect(
      page.getByRole("heading", { name: "Członkowie" })
    ).toBeVisible()
    await expect(page.getByText("Bob Builder")).toBeVisible()
    await expect(page.getByText("Carol Danvers")).toBeVisible()

    // Single role update for Bob Builder (MEMBER -> ADMIN)
    await page
      .getByRole("combobox", { name: "Zmień rolę dla Bob Builder" })
      .click()
    await page.getByRole("option", { name: "Administrator" }).click()

    await expect(
      page.getByText("Rola członka została zaktualizowana.")
    ).toBeVisible()
    expect(mocks.rolePatchRequests).toHaveLength(1)
    expect(mocks.rolePatchRequests[0]?.contentType).toContain(
      "application/merge-patch+json"
    )
    expect(mocks.rolePatchRequests[0]?.body).toEqual({
      role: "/core-api/organization_roles/2",
    })

    // Bulk role update for Bob Builder and Carol Danvers -> MEMBER
    await page
      .getByRole("checkbox", { name: "Zaznacz wszystkich członków" })
      .click()
    await expect(page.getByText("Zaznaczono 2 członków")).toBeVisible()

    await page
      .getByRole("combobox", { name: "Wybierz rolę dla zaznaczonych członków" })
      .click()
    await page.getByRole("option", { name: "Członek" }).click()
    await page.getByRole("button", { name: "Zaktualizuj zaznaczone" }).click()

    await expect(page.getByText("Zaktualizowano 2 członków.")).toBeVisible()
    expect(mocks.rolePatchRequests).toHaveLength(3)

    // Remove Bob Builder via confirmation dialog
    await page.getByRole("button", { name: "Usuń Bob Builder" }).click()
    await expect(
      page.getByRole("heading", { name: "Czy na pewno chcesz usunąć członka?" })
    ).toBeVisible()
    await page.getByRole("button", { name: "Usuń", exact: true }).click()

    await expect(
      page.getByText("Bob Builder został usunięty z organizacji.")
    ).toBeVisible()
    await expect(
      page.getByRole("cell", { name: "Bob Builder" })
    ).not.toBeVisible()
    expect(mocks.deletedMemberIds).toEqual([102])

    // Invite Alice Smith from Members page header button
    await page.getByRole("button", { name: "Zaproś członka" }).click()
    await page.getByRole("button", { name: /Alice Smith/i }).click()
    await page.getByRole("button", { name: "Zaproś", exact: true }).click()

    await expect(
      page.getByText("Alice Smith został dodany do organizacji.")
    ).toBeVisible()
    await expect(page.getByText("Alice Smith", { exact: true })).toBeVisible()
  })

  test("renames organization and deletes organization from Settings page", async ({
    page,
    isMobile,
  }) => {
    const mocks = await setupOrganizationDetailsMocks(page)

    await page.goto("./organizations/1/settings")

    await expect(
      page.getByRole("heading", { name: "Ustawienia" })
    ).toBeVisible()

    const nameInput = page.locator("#organization-settings-name")
    const saveButton = page.getByRole("button", { name: "Zapisz zmiany" })
    await expect(saveButton).toBeDisabled()

    await nameInput.fill("Acme Platform")
    await expect(saveButton).toBeEnabled()
    await saveButton.click()

    await expect(
      page.getByText("Pomyślnie zaktualizowano nazwę organizacji.")
    ).toBeVisible()
    const orgNav = getOrgNav(page, isMobile)
    await expect(orgNav.getByText("Acme Platform")).toBeVisible()
    expect(mocks.renameRequests).toHaveLength(1)
    expect(mocks.renameRequests[0]?.contentType).toContain(
      "application/merge-patch+json"
    )
    expect(mocks.renameRequests[0]?.body).toEqual({ name: "Acme Platform" })

    // Delete from Danger Zone redirects to /spa/organizations
    await page.getByRole("button", { name: "Usuń organizację" }).click()
    await expect(
      page.getByRole("heading", { name: "Usuń organizację" })
    ).toBeVisible()
    await page.getByRole("button", { name: "Usuń", exact: true }).click()

    await expect(page).toHaveURL(/\/spa\/organizations$/)
    expect(mocks.archivedOrgIds).toEqual([1])
  })

  test("renders not-found error state for invalid or 404 organization IDs", async ({
    page,
  }) => {
    await setupOrganizationDetailsMocks(page, { organizationStatus: 404 })

    await page.goto("./organizations/999/overview")
    await expect(
      page.getByRole("heading", { name: "Nie znaleziono organizacji" })
    ).toBeVisible()

    await page.goto("./organizations/not-a-number/overview")
    await expect(
      page.getByRole("heading", { name: "Nie znaleziono organizacji" })
    ).toBeVisible()
  })
})
