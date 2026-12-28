import { test, expect } from "@playwright/test"

test.use({ locale: "pl-PL" })

test.describe("Privacy Policy Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("policy/privacy")
  })

  test("renders without console errors", async ({ page }) => {
    await page.waitForLoadState("networkidle")
    const consoleErrors: string[] = []
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        if (!msg.text().includes("404") && !msg.text().includes("401")) {
          consoleErrors.push(msg.text())
        }
      }
    })
    await page.goto("policy/privacy")
    await page.waitForLoadState("networkidle")
    expect(consoleErrors).toEqual([])
  })

  test("renders main heading and sections", async ({ page }) => {
    const heading = page.getByRole("heading", {
      level: 1,
      name: "Polityka prywatności",
    })
    await expect(heading).toBeVisible()

    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "1. Administrator danych i postanowienia ogólne",
      })
    ).toBeVisible()
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "2. Zakres przetwarzanych danych osobowych",
      })
    ).toBeVisible()
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "10. Zmiany polityki prywatności",
      })
    ).toBeVisible()

    await expect(page.getByText("Paweł Poremba")).toBeVisible()
    await expect(page.getByText("projectcollab@nis-lab.com")).toBeVisible()
  })

  test("renders back button linking to home by default", async ({ page }) => {
    const backBtn = page.getByRole("button", { name: "Powróć" })
    await expect(backBtn).toBeVisible()
    await expect(backBtn).toHaveAttribute("href", "/")
    await expect(backBtn).toHaveClass(/bg-background/)
  })

  test("renders back button linking to referer when specified", async ({
    page,
  }) => {
    await page.goto("policy/privacy?referer=/signin")
    const backBtn = page.getByRole("button", { name: "Powróć" })
    await expect(backBtn).toBeVisible()
    await expect(backBtn).toHaveAttribute("href", "/signin")
  })

  test("renders footer with version date", async ({ page }) => {
    const footer = page.locator("footer").filter({ hasText: "ProjectCollab" })
    await expect(footer).toBeVisible()
    await expect(footer).toContainText(
      "Polityka prywatności ProjectCollab – wersja 2.0 (16.12.2026 r.)"
    )
  })
})

test.describe("Terms of Service Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("policy/terms")
  })

  test("renders without console errors", async ({ page }) => {
    await page.waitForLoadState("networkidle")
    const consoleErrors: string[] = []
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        if (!msg.text().includes("404") && !msg.text().includes("401")) {
          consoleErrors.push(msg.text())
        }
      }
    })
    await page.goto("policy/terms")
    await page.waitForLoadState("networkidle")
    expect(consoleErrors).toEqual([])
  })

  test("renders main heading and sections", async ({ page }) => {
    const heading = page.getByRole("heading", {
      level: 1,
      name: "Warunki korzystania z ProjectCollab",
    })
    await expect(heading).toBeVisible()

    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "1. Postanowienia ogólne",
      })
    ).toBeVisible()
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "2. Charakter ProjectCollab",
      })
    ).toBeVisible()
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "7. Postanowienia końcowe",
      })
    ).toBeVisible()
  })

  test("renders back button linking to home by default", async ({ page }) => {
    const backBtn = page.getByRole("button", { name: "Powróć" })
    await expect(backBtn).toBeVisible()
    await expect(backBtn).toHaveAttribute("href", "/")
    await expect(backBtn).toHaveClass(/bg-background/)
  })

  test("renders back button linking to referer when specified", async ({
    page,
  }) => {
    await page.goto("policy/terms?referer=/signup")
    const backBtn = page.getByRole("button", { name: "Powróć" })
    await expect(backBtn).toBeVisible()
    await expect(backBtn).toHaveAttribute("href", "/signup")
  })

  test("renders footer with version date", async ({ page }) => {
    const footer = page.locator("footer").filter({ hasText: "ProjectCollab" })
    await expect(footer).toBeVisible()
    await expect(footer).toContainText(
      "Warunki korzystania z ProjectCollab – wersja 2.0 (16.12.2026 r.)"
    )
  })
})

test.describe("Policy Hub Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("policy")
  })

  test("renders without console errors", async ({ page }) => {
    await page.waitForLoadState("networkidle")
    const consoleErrors: string[] = []
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        if (!msg.text().includes("404") && !msg.text().includes("401")) {
          consoleErrors.push(msg.text())
        }
      }
    })
    await page.goto("policy")
    await page.waitForLoadState("networkidle")
    expect(consoleErrors).toEqual([])
  })

  test("renders header and descriptions", async ({ page }) => {
    const heading = page.getByRole("heading", {
      level: 1,
      name: "Zasady i polityki",
    })
    await expect(heading).toBeVisible()

    await expect(
      page.getByRole("heading", { level: 2, name: "Warunki korzystania" })
    ).toBeVisible()
    await expect(
      page.getByRole("heading", { level: 2, name: "Polityka prywatności" })
    ).toBeVisible()

    await expect(
      page.getByText(
        "Zasady korzystania z niekomercyjnej platformy portfolio ProjectCollab, prawa i obowiązki użytkowników oraz warunki techniczne."
      )
    ).toBeVisible()
    await expect(
      page.getByText(
        "Informacje o przetwarzaniu i ochronie danych osobowych, podstawach prawnych, podmiotach przetwarzających oraz Twoich prawach RODO."
      )
    ).toBeVisible()
  })

  test("renders back button linking to landing page", async ({ page }) => {
    const backBtn = page.getByRole("button", { name: "Powróć" })
    await expect(backBtn).toBeVisible()
    await expect(backBtn).toHaveAttribute("href", "/")
    await expect(backBtn).toHaveClass(/bg-background/)
  })

  test("renders links to terms and privacy policies", async ({ page }) => {
    const termsLink = page.getByRole("link", {
      name: /Warunki korzystania/i,
    })
    await expect(termsLink).toBeVisible()
    await expect(termsLink).toHaveAttribute("href", "/policy/terms")

    const privacyLink = page.getByRole("link", {
      name: /Polityka prywatności/i,
    })
    await expect(privacyLink).toBeVisible()
    await expect(privacyLink).toHaveAttribute("href", "/policy/privacy")
  })
})
