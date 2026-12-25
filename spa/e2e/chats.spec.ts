import { expect, test, type Page } from "@playwright/test"

test.use({ locale: "pl-PL" })

interface MockUser {
  id: number
  email: string
  username: string
}

interface MockChat {
  id: number
  name: string
  type: "general" | "direct" | "group"
  organizationId: number
  chatMembers: Array<{
    id: number
    member: MockUser
    role: "CREATOR" | "ADMIN" | "MODERATOR" | "MEMBER"
    joinedAt: string
  }>
}

interface MockMessage {
  id: number
  chatId: number
  content: string
  sender: MockUser
  systemType?: "member_joined" | "member_removed" | null
  systemPayload?: {
    userId: number
    username: string
    email: string
  } | null
  createdAt: string
  updatedAt: string | null
  isDeleted: boolean
  parentIri: string | null
}

const currentUser: MockUser = {
  id: 42,
  email: "john.doe@example.com",
  username: "John Doe",
}

const bobUser: MockUser = {
  id: 7,
  email: "bob@example.com",
  username: "Bob Builder",
}

const carolUser: MockUser = {
  id: 8,
  email: "carol@example.com",
  username: "Carol Danvers",
}

async function setupChatsMocks(page: Page) {
  let nextChatId = 100
  let nextMessageId = 500

  const chats: MockChat[] = [
    {
      id: 21,
      name: "Ogólny",
      type: "general",
      organizationId: 1,
      chatMembers: [
        {
          id: 1,
          member: currentUser,
          role: "CREATOR",
          joinedAt: "2026-10-01T10:00:00Z",
        },
        {
          id: 2,
          member: bobUser,
          role: "MEMBER",
          joinedAt: "2026-10-01T10:00:00Z",
        },
      ],
    },
    {
      id: 22,
      name: "Core Devs",
      type: "group",
      organizationId: 1,
      chatMembers: [
        {
          id: 3,
          member: currentUser,
          role: "CREATOR",
          joinedAt: "2026-10-02T10:00:00Z",
        },
        {
          id: 4,
          member: bobUser,
          role: "MEMBER",
          joinedAt: "2026-10-02T10:00:00Z",
        },
      ],
    },
    {
      id: 23,
      name: "Product Sync",
      type: "group",
      organizationId: 1,
      chatMembers: [
        {
          id: 5,
          member: bobUser,
          role: "CREATOR",
          joinedAt: "2026-10-03T10:00:00Z",
        },
        {
          id: 6,
          member: currentUser,
          role: "MEMBER",
          joinedAt: "2026-10-03T10:05:00Z",
        },
      ],
    },
  ]

  const messages: MockMessage[] = [
    {
      id: 101,
      chatId: 21,
      content: "Witajcie w czacie ogólnym!",
      sender: bobUser,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      isDeleted: false,
      parentIri: null,
    },
    {
      id: 102,
      chatId: 22,
      content: "Plan wdrożenia na dzisiaj",
      sender: currentUser,
      createdAt: new Date().toISOString(),
      updatedAt: null,
      isDeleted: false,
      parentIri: null,
    },
  ]

  const serializeChat = (chat: MockChat) => ({
    "@id": `/core-api/chats/${chat.id}`,
    "@type": "Chat",
    id: chat.id,
    name: chat.name,
    type: chat.type,
    organization: `/core-api/organizations/${chat.organizationId}`,
    chatMembers: chat.chatMembers.map((cm) => ({
      "@id": `/.well-known/genid/${cm.id}`,
      "@type": "ChatMember",
      id: cm.id,
      member: {
        "@id": `/core-api/users/${cm.member.id}`,
        id: cm.member.id,
        email: cm.member.email,
        username: cm.member.username,
      },
      role: { value: cm.role },
      joinedAt: cm.joinedAt,
    })),
  })

  const serializeMessage = (msg: MockMessage) => ({
    "@id": `/core-api/messages/${msg.id}`,
    "@type": "Message",
    id: msg.id,
    content: msg.content,
    chat: `/core-api/chats/${msg.chatId}`,
    sender: {
      "@id": "/.well-known/genid/sender",
      member: {
        "@id": `/core-api/users/${msg.sender.id}`,
        id: msg.sender.id,
        email: msg.sender.email,
        username: msg.sender.username,
      },
    },
    systemType: msg.systemType ?? null,
    systemPayload: msg.systemPayload ?? null,
    createdAt: msg.createdAt,
    updatedAt: msg.updatedAt,
    isDeleted: msg.isDeleted,
    parent: msg.parentIri,
  })

  await page.route("**/.well-known/mercure*", (route) => route.abort())

  await page.route("**/core-api/users/me", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        "@id": `/core-api/users/${currentUser.id}`,
        ...currentUser,
        roles: ["ROLE_USER"],
        isVerified: true,
      }),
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

  await page.route("**/core-api/organization_members*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [
          {
            id: 101,
            organization: "/core-api/organizations/1",
            member: currentUser,
            role: { value: "CREATOR" },
            isBlocked: false,
            joinedAt: "2026-10-01T10:00:00Z",
          },
          {
            id: 102,
            organization: "/core-api/organizations/1",
            member: bobUser,
            role: { value: "MEMBER" },
            isBlocked: false,
            joinedAt: "2026-10-02T10:00:00Z",
          },
          {
            id: 103,
            organization: "/core-api/organizations/1",
            member: carolUser,
            role: { value: "ADMIN" },
            isBlocked: false,
            joinedAt: "2026-10-03T10:00:00Z",
          },
        ],
        totalItems: 3,
      }),
    })
  })

  await page.route("**/core-api/projects*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [
          {
            "@id": "/core-api/projects/10",
            id: 10,
            name: "Acme Platform",
            isArchived: false,
            organization: "/core-api/organizations/1",
          },
        ],
        totalItems: 1,
      }),
    })
  })

  await page.route("**/core-api/issues*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [
          {
            "@id": "/core-api/issues/101",
            id: 101,
            key: "ACME-101",
            title: "Build chat mentions",
            project: "/core-api/projects/10",
          },
        ],
        totalItems: 1,
      }),
    })
  })

  await page.route("**/core-api/sprints*", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/ld+json",
      body: JSON.stringify({
        member: [
          {
            "@id": "/core-api/sprints/201",
            id: 201,
            name: "Sprint 4",
            startDate: "2026-12-01T00:00:00Z",
            endDate: "2026-12-14T23:59:59Z",
            project: "/core-api/projects/10",
          },
        ],
        totalItems: 1,
      }),
    })
  })

  await page.route(/\/core-api\/chats(\/|\?|$)/, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname

    if (request.method() === "GET" && /\/core-api\/chats\/\d+$/.test(path)) {
      const id = Number(path.split("/").pop())
      const found = chats.find((c) => c.id === id)
      if (!found) {
        await route.fulfill({ status: 404, body: JSON.stringify({}) })
        return
      }
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify(serializeChat(found)),
      })
      return
    }

    if (request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          member: chats.map(serializeChat),
          totalItems: chats.length,
        }),
      })
      return
    }

    if (request.method() === "POST") {
      const payload = request.postDataJSON() as {
        name: string
        type: "direct" | "group"
        members?: string[]
      }
      const allUsers = [bobUser, carolUser]
      const extraMembers = (payload.members ?? [])
        .map((email) => allUsers.find((u) => u.email === email))
        .filter((u): u is MockUser => Boolean(u))
        .map((user, idx) => ({
          id: nextChatId * 10 + idx + 2,
          member: user,
          role: "MEMBER" as const,
          joinedAt: new Date().toISOString(),
        }))

      const created: MockChat = {
        id: nextChatId++,
        name: payload.name,
        type: payload.type,
        organizationId: 1,
        chatMembers: [
          {
            id: nextChatId * 10 + 1,
            member: currentUser,
            role: "CREATOR",
            joinedAt: new Date().toISOString(),
          },
          ...extraMembers,
        ],
      }
      chats.push(created)

      await route.fulfill({
        status: 201,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": `/core-api/chats/${created.id}`,
          id: created.id,
          name: created.name,
          type: created.type,
          organization: "/core-api/organizations/1",
          chatMembers: created.chatMembers.map(
            (cm) => `/.well-known/genid/${cm.id}`
          ),
        }),
      })
      return
    }

    await route.continue()
  })

  await page.route(/\/core-api\/chat_members(\/|\?|$)/, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname

    if (
      request.method() === "DELETE" &&
      /\/core-api\/chat_members\/\d+$/.test(path)
    ) {
      const chatMemberId = Number(path.split("/").pop())
      const targetChat = chats.find((c) =>
        c.chatMembers.some((cm) => cm.id === chatMemberId)
      )
      const removedEntry = targetChat?.chatMembers.find(
        (cm) => cm.id === chatMemberId
      )

      if (!targetChat || !removedEntry) {
        await route.fulfill({ status: 404, body: JSON.stringify({}) })
        return
      }

      targetChat.chatMembers = targetChat.chatMembers.filter(
        (cm) => cm.id !== chatMemberId
      )
      messages.push({
        id: nextMessageId++,
        chatId: targetChat.id,
        content: `@${removedEntry.member.username} was removed from the chat`,
        sender: currentUser,
        systemType: "member_removed",
        systemPayload: {
          userId: removedEntry.member.id,
          username: removedEntry.member.username,
          email: removedEntry.member.email,
        },
        createdAt: new Date().toISOString(),
        updatedAt: null,
        isDeleted: false,
        parentIri: null,
      })

      await route.fulfill({ status: 204, body: "" })
      return
    }

    const payload = request.postDataJSON() as {
      chat: string
      member: string
    }
    const chatId = Number(payload.chat.split("/").pop())
    const userId = Number(payload.member.split("/").pop())
    const chat = chats.find((c) => c.id === chatId)
    const invitedUser = [bobUser, carolUser].find((u) => u.id === userId)

    if (chat && invitedUser) {
      chat.chatMembers.push({
        id: nextChatId * 100 + userId,
        member: invitedUser,
        role: "MEMBER",
        joinedAt: new Date().toISOString(),
      })
      messages.push({
        id: nextMessageId++,
        chatId,
        content: `@${invitedUser.username} joined the chat`,
        sender: currentUser,
        systemType: "member_joined",
        systemPayload: {
          userId: invitedUser.id,
          username: invitedUser.username,
          email: invitedUser.email,
        },
        createdAt: new Date().toISOString(),
        updatedAt: null,
        isDeleted: false,
        parentIri: null,
      })
    }

    await route.fulfill({
      status: 201,
      contentType: "application/ld+json",
      body: JSON.stringify({ id: nextChatId * 100 + userId }),
    })
  })

  await page.route(/\/core-api\/messages(\/|\?|$)/, async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname

    if (request.method() === "GET") {
      const chatId = Number(url.searchParams.get("chat"))
      const chatMessages = messages.filter(
        (m) => m.chatId === chatId && !m.isDeleted
      )
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          member: chatMessages.map(serializeMessage),
          totalItems: chatMessages.length,
        }),
      })
      return
    }

    if (request.method() === "POST") {
      const payload = request.postDataJSON() as {
        content: string
        chat: string
        parent?: string
      }
      const chatId = Number(payload.chat.split("/").pop())
      const created: MockMessage = {
        id: nextMessageId++,
        chatId,
        content: payload.content,
        sender: currentUser,
        createdAt: new Date().toISOString(),
        updatedAt: null,
        isDeleted: false,
        parentIri: payload.parent ?? null,
      }
      messages.push(created)

      await route.fulfill({
        status: 201,
        contentType: "application/ld+json",
        body: JSON.stringify(serializeMessage(created)),
      })
      return
    }

    if (
      request.method() === "PATCH" &&
      /\/core-api\/messages\/\d+$/.test(path)
    ) {
      const messageId = Number(path.split("/").pop())
      const payload = request.postDataJSON() as {
        content?: string
        isDeleted?: boolean
      }
      const found = messages.find((m) => m.id === messageId)
      if (!found) {
        await route.fulfill({ status: 404, body: JSON.stringify({}) })
        return
      }
      if (typeof payload.content === "string") {
        found.content = payload.content
      }
      if (typeof payload.isDeleted === "boolean") {
        found.isDeleted = payload.isDeleted
      }
      found.updatedAt = new Date().toISOString()

      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify(serializeMessage(found)),
      })
      return
    }

    await route.continue()
  })

  return { chats, messages }
}

test.describe("Organization Direct & Group Chats", () => {
  test("redirects /chats to General chat, switches to Group chat, invites a member, and edits a message", async ({
    page,
    isMobile,
  }) => {
    await setupChatsMocks(page)

    await page.goto("./organizations/1/chats")
    await expect(page).toHaveURL(/\/organizations\/1\/chats\/21$/)
    await expect(page.getByText("Witajcie w czacie ogólnym!")).toBeVisible()

    // Navigate to Core Devs group chat
    if (isMobile) {
      await page.getByRole("button", { name: "Lista czatów" }).click()
    }
    await page.getByRole("link", { name: "Core Devs" }).click()
    await expect(page).toHaveURL(/\/organizations\/1\/chats\/22$/)
    await expect(page.getByText("Plan wdrożenia na dzisiaj")).toBeVisible()

    // Invite Carol Danvers to Core Devs
    await page.getByRole("button", { name: "Zaproś", exact: true }).click()
    await page.getByRole("button", { name: /Carol Danvers/ }).click()
    await page.getByRole("button", { name: "Zaproś członka" }).click()
    await expect(
      page.getByText("@Carol Danvers dołączył(a) do czatu")
    ).toBeVisible()

    // Refresh while having the group chat open -> all 3 participants remain visible
    await page.reload()
    await expect(page).toHaveURL(/\/organizations\/1\/chats\/22$/)
    await expect(page.getByText("3 uczestników")).toBeVisible()
    await page.getByRole("button", { name: "Pokaż uczestników czatu" }).click()
    const participantsDialog = page.getByRole("dialog")
    await expect(
      participantsDialog.getByText("John Doe", { exact: true })
    ).toBeVisible()
    await expect(
      participantsDialog.getByText("Bob Builder", { exact: true })
    ).toBeVisible()
    await expect(
      participantsDialog.getByText("Carol Danvers", { exact: true })
    ).toBeVisible()

    // Creator removes Carol Danvers from Core Devs
    await page
      .getByRole("button", { name: "Usuń użytkownika Carol Danvers z czatu" })
      .click()
    await page.getByRole("button", { name: "Usuń", exact: true }).click()
    await expect(
      page.getByText("@Carol Danvers został(a) usunięty(a) z czatu")
    ).toBeVisible()

    // Edit own message inline and verify (edytowano) badge
    await page
      .locator("#message-102")
      .getByRole("button", { name: "Menu wiadomości" })
      .click()
    await page.getByRole("menuitem", { name: "Edytuj wiadomość" }).click()
    const editBox = page.getByRole("textbox", { name: "Edytuj wiadomość" })
    await editBox.fill("Zaktualizowany plan wdrożenia")
    await page.getByRole("button", { name: "Zapisz" }).click()

    await expect(page.getByText("Zaktualizowany plan wdrożenia")).toBeVisible()
    await expect(page.getByText("(edytowano)")).toBeVisible()
  })

  test("allows non-creator group chat participants to invite members while hiding remove actions", async ({
    page,
    isMobile,
  }) => {
    await setupChatsMocks(page)

    await page.goto("./organizations/1/chats/23")
    await expect(
      page.getByRole("heading", { name: "Product Sync" })
    ).toBeVisible()

    // Regular MEMBER can invite Carol Danvers to Product Sync
    await page.getByRole("button", { name: "Zaproś", exact: true }).click()
    await page.getByRole("button", { name: /Carol Danvers/ }).click()
    await page.getByRole("button", { name: "Zaproś członka" }).click()
    await expect(
      page.getByText("@Carol Danvers dołączył(a) do czatu")
    ).toBeVisible()

    // Regular MEMBER sees participants list and Creator badge, but cannot remove anyone
    await page.getByRole("button", { name: "Pokaż uczestników czatu" }).click()
    await expect(page.getByText("Twórca")).toBeVisible()
    await expect(
      page.getByRole("button", {
        name: /Usuń użytkownika .* z czatu/,
      })
    ).toHaveCount(0)
    if (!isMobile) {
      await page.getByRole("button", { name: "Zamknij", exact: true }).click()
    }
  })

  test("creates a 1:1 Direct Message, reuses it without duplicating, and creates a Group Chat", async ({
    page,
  }) => {
    const { chats } = await setupChatsMocks(page)

    await page.goto("./organizations/1/chats/21")
    await expect(page.getByText("Witajcie w czacie ogólnym!")).toBeVisible()

    // Start a Direct Message with Bob Builder
    await page.getByRole("button", { name: "Nowy czat" }).first().click()
    await page.getByRole("button", { name: /Bob Builder/ }).click()
    await page.getByRole("button", { name: "Rozpocznij czat" }).click()

    await expect(page).toHaveURL(/\/organizations\/1\/chats\/100$/)
    await expect(
      page.getByRole("heading", { name: "Bob Builder" })
    ).toBeVisible()
    // Direct chats must not show Invite button
    await expect(
      page.getByRole("button", { name: "Zaproś", exact: true })
    ).toHaveCount(0)

    // Opening New chat again for Bob Builder shows "Istniejący" and reuses chat 100
    const countBeforeReuse = chats.length
    await page.getByRole("button", { name: "Nowy czat" }).first().click()
    await page.getByRole("button", { name: /Bob Builder/ }).click()
    await page.getByRole("button", { name: "Otwórz czat" }).click()
    await expect(page).toHaveURL(/\/organizations\/1\/chats\/100$/)
    expect(chats.length).toBe(countBeforeReuse)

    // Create a new Group Chat with Carol Danvers
    await page.getByRole("button", { name: "Nowy czat" }).first().click()
    await page.getByRole("tab", { name: "Czat grupowy" }).click()
    await page.getByLabel("Nazwa czatu").fill("Design Team")
    await page.getByText("Carol Danvers").click()
    await page.getByRole("button", { name: "Utwórz czat grupowy" }).click()

    await expect(page).toHaveURL(/\/organizations\/1\/chats\/101$/)
    await expect(
      page.getByRole("heading", { name: "Design Team" })
    ).toBeVisible()
  })

  test("supports @user and #resource autocomplete in message input and inline message editing, renders mention chips, and navigates #chat links", async ({
    page,
  }) => {
    await setupChatsMocks(page)

    await page.goto("./organizations/1/chats/22")
    await expect(page.getByRole("heading", { name: "Core Devs" })).toBeVisible()

    const composer = page.getByLabel("Treść wiadomości")
    await composer.click()
    await composer.type("Hej @Bob")

    const suggestionsList = page.getByRole("listbox", {
      name: "Podpowiedzi wzmianek",
    })
    await expect(suggestionsList).toBeVisible()
    await expect(
      suggestionsList.getByRole("option", { name: /@Bob Builder/ })
    ).toBeVisible()
    await composer.press("Enter")

    await expect(composer).toHaveValue("Hej @Bob Builder ")

    await composer.type("sprawdź #ACME")
    await expect(
      suggestionsList.getByRole("option", { name: /#ACME-101/ })
    ).toBeVisible()
    await composer.press("Tab")
    await expect(composer).toHaveValue("Hej @Bob Builder sprawdź #ACME-101 ")

    await composer.type("oraz #Product")
    await expect(
      suggestionsList.getByRole("option", { name: /#Product Sync/ })
    ).toBeVisible()
    await suggestionsList.getByRole("option", { name: /#Product Sync/ }).click()

    await composer.press("Enter")

    const userMention = page
      .locator('[data-mention-kind="user"]')
      .filter({ hasText: "@Bob Builder" })
    const issueMention = page
      .locator('a[data-mention-kind="issue"]')
      .filter({ hasText: "#ACME-101" })
    const chatMention = page
      .locator('a[data-mention-kind="chat"]')
      .filter({ hasText: "#Product Sync" })

    await expect(userMention).toBeVisible()
    await expect(issueMention).toHaveAttribute(
      "href",
      "/organizations/1/projects/10/issues/101"
    )
    await expect(chatMention).toBeVisible()

    // Inline message edit: Escape closes mention autocomplete without closing the edit form
    const ownMessage = page.locator("#message-102")
    await ownMessage.getByRole("button", { name: "Menu wiadomości" }).click()
    await page.getByRole("menuitem", { name: "Edytuj wiadomość" }).click()

    const editTextarea = page.getByLabel("Edytuj wiadomość")
    await expect(editTextarea).toBeVisible()
    await editTextarea.press("End")
    await editTextarea.type(" #Spr")
    await expect(suggestionsList).toBeVisible()

    await editTextarea.press("Escape")
    await expect(suggestionsList).toHaveCount(0)
    await expect(editTextarea).toBeVisible()

    // Re-open autocomplete at a new trigger position and select Sprint 4, then save
    await editTextarea.press("Backspace")
    await editTextarea.press("Backspace")
    await editTextarea.press("Backspace")
    await editTextarea.press("Backspace")
    await editTextarea.type(" #Spr")
    await expect(
      suggestionsList.getByRole("option", { name: /#Sprint 4/ })
    ).toBeVisible()
    await editTextarea.press("Enter")
    await page.getByRole("button", { name: "Zapisz" }).click()

    await expect(
      page
        .locator('a[data-mention-kind="sprint"]')
        .filter({ hasText: "#Sprint 4" })
    ).toHaveAttribute("href", "/organizations/1/projects/10/sprints")

    // Clicking a #chat mention navigates client-side via TanStack Router
    await chatMention.click()
    await expect(page).toHaveURL(/\/organizations\/1\/chats\/23$/)
    await expect(
      page.getByRole("heading", { name: "Product Sync" })
    ).toBeVisible()
  })

  test.describe("English user locale", () => {
    test.use({ locale: "en-US" })

    test("translates the General chat name and system join/remove messages into English", async ({
      page,
      isMobile,
    }) => {
      await setupChatsMocks(page)

      await page.goto("./organizations/1/chats")
      await expect(page).toHaveURL(/\/organizations\/1\/chats\/21$/)
      // Backend returns name: "Ogólny", rendered as "General" in English
      await expect(page.getByRole("heading", { name: "General" })).toBeVisible()

      if (isMobile) {
        await page.getByRole("button", { name: "Chats list" }).click()
      }
      await page.getByRole("link", { name: "Core Devs" }).click()
      await expect(page).toHaveURL(/\/organizations\/1\/chats\/22$/)

      // Invite Carol Danvers -> localized English system message
      await page.getByRole("button", { name: "Invite", exact: true }).click()
      await page.getByRole("button", { name: /Carol Danvers/ }).click()
      await page.getByRole("button", { name: "Invite member" }).click()
      await expect(
        page.getByText("@Carol Danvers joined the chat")
      ).toBeVisible()

      // Remove Carol Danvers -> localized English system message
      await page.getByRole("button", { name: "Show chat participants" }).click()
      await page
        .getByRole("button", { name: "Remove Carol Danvers from chat" })
        .click()
      await page.getByRole("button", { name: "Remove", exact: true }).click()
      await expect(
        page.getByText("@Carol Danvers was removed from the chat")
      ).toBeVisible()
    })
  })
})
