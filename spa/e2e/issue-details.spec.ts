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

interface MockAttachment {
  "@id": string
  id: number
  type: string
  path: string
  originalName: string
  pendingScan: boolean
  uploadedAt: string
}

async function setupIssueDetailsMocks(
  page: Page,
  options: { role?: "ADMIN" | "VIEWER" } = {}
) {
  const role = options.role ?? "ADMIN"
  const patchPayloads: Array<Record<string, unknown>> = []
  const downloadRequestedIds: number[] = []
  let nextAttachmentId = 100

  let currentIssue: Record<string, unknown> = {
    "@id": "/core-api/issues/42",
    "@type": "Issue",
    id: 42,
    key: "WEB-42",
    title: "Issue linking and attachments",
    description: "Verify linking, relations, and authenticated attachments",
    status: {
      "@id": "/core-api/issue_statuses/1",
      id: 1,
      value: "In Progress",
    },
    type: { "@id": "/core-api/issue_types/1", id: 1, value: "Task" },
    resolution: null,
    priority: "high",
    estimated: 120,
    loggedTime: 60,
    startDate: null,
    endDate: null,
    createdAt: "2026-12-01T10:00:00Z",
    updatedAt: "2026-12-02T10:00:00Z",
    project: "/core-api/projects/11",
    reporter: AUTHENTICATED_USER,
    assignees: [],
    parentIssue: {
      "@id": "/core-api/issues/10",
      id: 10,
      key: "WEB-10",
      title: "Parent epic",
      isArchived: false,
    },
    children: [
      {
        "@id": "/core-api/issues/43",
        id: 43,
        key: "WEB-43",
        title: "Subtask item",
        isArchived: false,
      },
    ],
    relatedIssues: [
      {
        "@id": "/core-api/issues/44",
        id: 44,
        key: "WEB-44",
        title: "Related feature",
        isArchived: false,
      },
    ],
    relatedByIssues: [
      {
        "@id": "/core-api/issues/45",
        id: 45,
        key: "WEB-45",
        title: "Incoming link",
        isArchived: false,
      },
    ],
    attachments: [
      {
        "@id": "/core-api/attachments/7",
        id: 7,
        type: "application/pdf",
        path: "c4f9b90e-65a1-4fd7-89a3-876543210000",
        originalName: "initial-spec.pdf",
        pendingScan: false,
        uploadedAt: "2026-12-03T10:00:00Z",
      },
    ] as MockAttachment[],
    isArchived: false,
  }

  const searchableIssues = [
    {
      "@id": "/core-api/issues/10",
      id: 10,
      key: "WEB-10",
      title: "Parent epic",
      status: "/core-api/issue_statuses/1",
      type: "/core-api/issue_types/1",
      priority: "medium",
      createdAt: "2026-12-01T08:00:00Z",
      isArchived: false,
    },
    {
      "@id": "/core-api/issues/44",
      id: 44,
      key: "WEB-44",
      title: "Related feature",
      status: "/core-api/issue_statuses/1",
      type: "/core-api/issue_types/1",
      priority: "medium",
      createdAt: "2026-12-01T08:00:00Z",
      isArchived: false,
    },
    {
      "@id": "/core-api/issues/50",
      id: 50,
      key: "WEB-50",
      title: "New linked issue",
      status: "/core-api/issue_statuses/1",
      type: "/core-api/issue_types/1",
      priority: "low",
      createdAt: "2026-12-01T09:00:00Z",
      isArchived: false,
    },
  ]

  await page.route("**/core-api/**", async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const pathname = url.pathname
    const method = request.method()

    if (pathname === "/core-api/users/me") {
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify(AUTHENTICATED_USER),
      })
    }

    if (pathname === "/core-api/organizations/1") {
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": "/core-api/organizations/1",
          id: 1,
          name: "Acme Org",
        }),
      })
    }

    if (pathname === "/core-api/projects/11") {
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          "@id": "/core-api/projects/11",
          id: 11,
          name: "Web App",
          organization: "/core-api/organizations/1",
        }),
      })
    }

    if (pathname === "/core-api/project_members") {
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          member: [
            {
              "@id": "/core-api/project_members/1",
              id: 1,
              project: "/core-api/projects/11",
              member: AUTHENTICATED_USER,
              role: { "@id": "/core-api/project_roles/1", id: 1, value: role },
              isBlocked: false,
              joinedAt: "2026-12-01T08:00:00Z",
            },
          ],
        }),
      })
    }

    if (pathname === "/core-api/organization_members") {
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({ member: [] }),
      })
    }

    if (pathname === "/core-api/issue_statuses") {
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          member: [
            {
              "@id": "/core-api/issue_statuses/1",
              id: 1,
              value: "In Progress",
            },
          ],
        }),
      })
    }

    if (pathname === "/core-api/issue_types") {
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({
          member: [{ "@id": "/core-api/issue_types/1", id: 1, value: "Task" }],
        }),
      })
    }

    if (pathname === "/core-api/resolutions") {
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({ member: [] }),
      })
    }

    if (pathname === "/core-api/comments") {
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({ member: [] }),
      })
    }

    if (pathname === "/core-api/issues" && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({ member: searchableIssues }),
      })
    }

    if (pathname === "/core-api/issues/42" && method === "GET") {
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify(currentIssue),
      })
    }

    if (pathname === "/core-api/issues/42" && method === "PATCH") {
      const payload = request.postDataJSON() as Record<string, unknown>
      patchPayloads.push(payload)
      if ("parentIssue" in payload) {
        currentIssue = {
          ...currentIssue,
          parentIssue:
            payload.parentIssue === null
              ? null
              : (searchableIssues.find(
                  (i) => i["@id"] === payload.parentIssue
                ) ?? null),
        }
      }
      if ("relatedIssues" in payload && Array.isArray(payload.relatedIssues)) {
        const iris = payload.relatedIssues as string[]
        currentIssue = {
          ...currentIssue,
          relatedIssues: iris
            .map((iri) => searchableIssues.find((i) => i["@id"] === iri))
            .filter(Boolean),
        }
      }
      return route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify(currentIssue),
      })
    }

    if (pathname === "/core-api/attachments" && method === "POST") {
      const id = nextAttachmentId++
      const created: MockAttachment = {
        "@id": `/core-api/attachments/${id}`,
        id,
        type: "text/plain",
        path: `opaque-uuid-${id}`,
        originalName: "uploaded-notes.txt",
        pendingScan: true,
        uploadedAt: "2026-12-08T12:00:00Z",
      }
      currentIssue = {
        ...currentIssue,
        attachments: [
          ...(currentIssue.attachments as MockAttachment[]),
          created,
        ],
      }
      return route.fulfill({
        status: 201,
        contentType: "application/ld+json",
        body: JSON.stringify(created),
      })
    }

    const downloadMatch = pathname.match(
      /^\/core-api\/attachments\/(\d+)\/download$/
    )
    if (downloadMatch && method === "GET") {
      downloadRequestedIds.push(Number.parseInt(downloadMatch[1] ?? "0", 10))
      return route.fulfill({
        status: 200,
        contentType: "application/octet-stream",
        headers: {
          "Content-Disposition": 'attachment; filename="initial-spec.pdf"',
          "X-Content-Type-Options": "nosniff",
        },
        body: "private pdf binary",
      })
    }

    const deleteMatch = pathname.match(/^\/core-api\/attachments\/(\d+)$/)
    if (deleteMatch && method === "DELETE") {
      const deleteId = Number.parseInt(deleteMatch[1] ?? "0", 10)
      currentIssue = {
        ...currentIssue,
        attachments: (currentIssue.attachments as MockAttachment[]).filter(
          (entry) => entry.id !== deleteId
        ),
      }
      return route.fulfill({ status: 204, body: "" })
    }

    return route.fulfill({ status: 404, body: "{}" })
  })

  return {
    getPatchPayloads: () => patchPayloads,
    getDownloadRequestedIds: () => downloadRequestedIds,
  }
}

test.describe("Issue Details: linking, relations, and attachments", () => {
  test("links/clears parent and related issues, displays relations, and uploads/downloads/deletes attachments", async ({
    page,
  }) => {
    const mocks = await setupIssueDetailsMocks(page, { role: "ADMIN" })

    await page.goto("/organizations/1/projects/11/issues/42")

    await expect(page.getByText("WEB-42")).toBeVisible()
    await expect(page.getByRole("link", { name: "WEB-10" })).toBeVisible()
    await expect(page.getByRole("link", { name: "WEB-44" })).toBeVisible()
    await expect(
      page.getByRole("link", { name: /WEB-43 – Subtask item/ })
    ).toBeVisible()
    await expect(
      page.getByRole("link", { name: /WEB-45 – Incoming link/ })
    ).toBeVisible()

    // Clear parent issue and add WEB-50 as related issue
    await page.getByRole("button", { name: "Remove issue WEB-10" }).click()
    await page.locator("#issue-detail-related").click()
    await page.getByRole("button", { name: /WEB-50/ }).click()
    await page.keyboard.press("Escape")

    await page.getByRole("button", { name: "Save changes" }).click()
    await expect(page.getByText("Issue changes have been saved.")).toBeVisible()

    const patches = mocks.getPatchPayloads()
    expect(patches).toHaveLength(1)
    expect(patches[0]?.parentIssue).toBeNull()
    expect(patches[0]?.relatedIssues).toEqual([
      "/core-api/issues/44",
      "/core-api/issues/50",
    ])

    // Download existing attachment via authenticated endpoint
    await page
      .getByRole("button", { name: "Download initial-spec.pdf" })
      .click()
    await expect.poll(() => mocks.getDownloadRequestedIds()).toEqual([7])

    // Upload a new attachment and verify pending-scan badge + disabled download + 20 MB hint
    await expect(page.getByText("Maximum file size: 20 MB")).toBeVisible()
    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles({
      name: "uploaded-notes.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("hello attachment"),
    })
    await expect(page.getByText("uploaded-notes.txt")).toBeVisible()
    await expect(page.getByText("Scanning...")).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Download uploaded-notes.txt" })
    ).toBeDisabled()

    // Delete the uploaded attachment via AlertDialog confirmation
    await page
      .getByRole("button", { name: "Delete uploaded-notes.txt" })
      .click()
    await page.getByRole("button", { name: "Delete", exact: true }).click()
    await expect(
      page.getByRole("button", { name: "Download uploaded-notes.txt" })
    ).toHaveCount(0)
  })

  test("renders read-only linking and hides upload/delete for VIEWER while allowing download", async ({
    page,
  }) => {
    const mocks = await setupIssueDetailsMocks(page, { role: "VIEWER" })

    await page.goto("/organizations/1/projects/11/issues/42")

    await expect(page.getByRole("link", { name: "WEB-10" })).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Remove issue WEB-10" })
    ).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Add attachment" })
    ).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Delete initial-spec.pdf" })
    ).toHaveCount(0)

    await page
      .getByRole("button", { name: "Download initial-spec.pdf" })
      .click()
    await expect.poll(() => mocks.getDownloadRequestedIds()).toEqual([7])
  })
})
