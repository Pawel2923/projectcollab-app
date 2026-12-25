import { test, expect } from "@playwright/test"

test.use({ locale: "pl-PL" })

test.describe("Landing Page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("./")
  })

  test("renders without any console errors or Base UI button warnings", async ({
    page,
  }) => {
    await page.waitForLoadState("networkidle")
    const consoleErrors: string[] = []
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        if (!msg.text().includes("404") && !msg.text().includes("401")) {
          consoleErrors.push(msg.text())
        }
      }
    })
    await page.goto("./")
    await page.waitForLoadState("networkidle")
    expect(consoleErrors).toEqual([])
  })

  test("renders navigation bar and brand identity", async ({ page }) => {
    await expect(page.locator("nav").first()).toBeVisible()
    const brandLink = page.getByRole("link", { name: "ProjectCollab" })
    await expect(brandLink).toBeVisible()
    await expect(brandLink).toHaveAttribute("href", "/")
  })

  test("renders auth actions in navigation", async ({ page, isMobile }) => {
    if (isMobile) {
      test.skip()
    }
    const loginBtn = page.getByRole("button", { name: "Zaloguj się" })
    const signupBtn = page.getByRole("button", { name: "Zarejestruj się" })

    await expect(loginBtn).toBeVisible()
    await expect(loginBtn).toHaveAttribute("href", "/signin")
    await expect(signupBtn).toBeVisible()
    await expect(signupBtn).toHaveAttribute("href", "/signup")
  })

  test("renders auth actions in mobile navigation menu", async ({
    page,
    isMobile,
  }) => {
    if (!isMobile) {
      test.skip()
    }
    const openMenuButton = page.getByRole("button", {
      name: "Otwórz menu nawigacji",
    })
    await expect(openMenuButton).toBeVisible()
    await openMenuButton.click()

    const sheet = page.getByRole("dialog")
    await expect(sheet).toBeVisible()

    const loginBtn = sheet.getByRole("button", { name: "Zaloguj się" })
    const signupBtn = sheet.getByRole("button", { name: "Zarejestruj się" })

    await expect(loginBtn).toBeVisible()
    await expect(loginBtn).toHaveAttribute("href", "/signin")
    await expect(signupBtn).toBeVisible()
    await expect(signupBtn).toHaveAttribute("href", "/signup")
  })

  test("renders hero section with heading and call-to-action", async ({
    page,
  }) => {
    const heroHeading = page.getByRole("heading", {
      name: "Planuj, twórz i współpracuj",
    })
    await expect(heroHeading).toBeVisible()

    const heroSubtext = page.getByText(
      "Zapewnij swojemu zespołowi narzędzia do zarządzania projektami i komunikacji w jednej aplikacji"
    )
    await expect(heroSubtext).toBeVisible()

    const startButton = page.getByRole("button", { name: "Rozpocznij" })
    await expect(startButton).toBeVisible()
    await expect(startButton).toHaveAttribute("href", "/signup")

    const heroImg = page.getByAltText("Podsumowanie projektu")
    await expect(heroImg).toBeVisible()
  })

  test("renders feature sections", async ({ page }) => {
    await expect(
      page.getByRole("heading", {
        name: "Organizuj swoją pracę z użyciem intuicyjnego interfejsu",
      })
    ).toBeVisible()
    await expect(page.getByAltText("Przegląd organizacji")).toBeVisible()

    await expect(
      page.getByRole("heading", { name: "Rozmawiaj dzięki czatowi" })
    ).toBeVisible()
    await expect(page.getByAltText("Przykładowy czat")).toBeVisible()

    await expect(
      page.getByRole("heading", {
        name: "Synchronizuj ze swoimi kalendarzami",
      })
    ).toBeVisible()
    await expect(page.getByAltText("Kalendarz projektu")).toBeVisible()
  })

  test("renders footer with copyright and policy links", async ({ page }) => {
    const footer = page.locator("footer").filter({ hasText: "ProjectCollab" })
    await expect(footer).toBeVisible()

    const currentYear = new Date().getFullYear().toString()
    await expect(footer).toContainText(`ProjectCollab © ${currentYear}`)

    const privacyLink = footer.getByRole("link", {
      name: "Polityka prywatności",
    })
    await expect(privacyLink).toBeVisible()
    await expect(privacyLink).toHaveAttribute("href", "/policy/privacy")

    const termsLink = footer.getByRole("link", {
      name: "Warunki korzystania",
    })
    await expect(termsLink).toBeVisible()
    await expect(termsLink).toHaveAttribute("href", "/policy/terms")
  })

  test("allows switching language between Polish and English", async ({
    page,
    isMobile,
  }) => {
    if (isMobile) {
      test.skip()
    }
    // Polish by default
    await expect(
      page.getByRole("heading", { name: "Planuj, twórz i współpracuj" })
    ).toBeVisible()

    // Open language switcher dropdown
    const langBtn = page.getByRole("button", { name: "Zmień język" })
    await expect(langBtn).toBeVisible()
    await langBtn.click()

    // Select English option
    const englishOption = page.getByRole("menuitem", { name: /English/i })
    await expect(englishOption).toBeVisible()
    await englishOption.click()

    // Verify English translations are rendered
    await expect(
      page.getByRole("heading", { name: "Plan, build, and collaborate" })
    ).toBeVisible()
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Get started" })
    ).toBeVisible()
  })

  test("allows switching language between Polish and English in mobile menu", async ({
    page,
    isMobile,
  }) => {
    if (!isMobile) {
      test.skip()
    }
    await expect(
      page.getByRole("heading", { name: "Planuj, twórz i współpracuj" })
    ).toBeVisible()

    const openMenuButton = page.getByRole("button", {
      name: "Otwórz menu nawigacji",
    })
    await expect(openMenuButton).toBeVisible()
    await openMenuButton.click()

    const sheet = page.getByRole("dialog")
    await expect(sheet).toBeVisible()

    const englishOption = sheet.getByRole("button", { name: /English/i })
    await expect(englishOption).toBeVisible()
    await englishOption.click()

    await expect(
      page.getByRole("heading", { name: "Plan, build, and collaborate" })
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Get started" })
    ).toBeVisible()

    const openEnglishMenuButton = page.getByRole("button", {
      name: "Open navigation menu",
    })
    await expect(openEnglishMenuButton).toBeVisible()
    await openEnglishMenuButton.click()

    const englishSheet = page.getByRole("dialog")
    await expect(englishSheet).toBeVisible()
    await expect(
      englishSheet.getByRole("button", { name: "Sign in" })
    ).toBeVisible()
    await expect(
      englishSheet.getByRole("button", { name: "Sign up" })
    ).toBeVisible()
  })
})
