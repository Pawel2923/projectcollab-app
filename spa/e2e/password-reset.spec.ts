import { expect, test } from "@playwright/test"

test.use({ locale: "pl-PL" })

test.describe("Password reset", () => {
  test("validates the reset request email and shows privacy-safe confirmation", async ({
    page,
  }) => {
    await page.goto("./reset-password")

    await expect(
      page.getByRole("heading", { name: "Zresetuj hasło" })
    ).toBeVisible()
    await page.getByRole("button", { name: "Wyślij link resetujący" }).click()
    await expect(page.getByText("Email jest wymagany")).toBeVisible()

    await page.locator("#reset-email").fill("person@example.com")
    await page.route("**/core-api/reset-password/send", async (route) => {
      await route.fulfill({
        status: 202,
        contentType: "application/ld+json",
        body: JSON.stringify({ code: "RESET_PASSWORD_EMAIL_SENT" }),
      })
    })
    await page.getByRole("button", { name: "Wyślij link resetujący" }).click()

    await expect(page).toHaveURL(/\/reset-password\/sent$/)
    await expect(
      page.getByRole("heading", { name: "Sprawdź swoją skrzynkę email" })
    ).toBeVisible()
    await expect(
      page.getByText(/Jeśli istnieje konto z tym adresem email/)
    ).toBeVisible()
  })

  test("offers a new-link path when the reset token is invalid", async ({
    page,
  }) => {
    await page.route("**/core-api/reset-password/validate**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({ isValid: false }),
      })
    })
    await page.goto("./reset-password/form?token=expired-token")

    await expect(
      page.getByRole("heading", {
        name: "Link resetujący jest nieprawidłowy lub wygasł",
      })
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Poproś o nowy link" })
    ).toHaveAttribute("href", "/reset-password")
  })

  test("keeps a rate-limited request on the same privacy-safe confirmation", async ({
    page,
  }) => {
    await page.route("**/core-api/reset-password/send", async (route) => {
      await route.fulfill({
        status: 429,
        contentType: "application/json",
        body: JSON.stringify({ message: "Too many requests" }),
      })
    })
    await page.goto("./reset-password")
    await page.locator("#reset-email").fill("person@example.com")
    await page.getByRole("button", { name: "Wyślij link resetujący" }).click()

    await expect(page).toHaveURL(/\/reset-password\/sent$/)
    await expect(
      page.getByText(/Jeśli istnieje konto z tym adresem email/)
    ).toBeVisible()
    await expect(page.getByText(/Niedawno wysłano/)).toHaveCount(0)
  })

  test("validates a new password, submits it, and confirms success", async ({
    page,
  }) => {
    await page.route("**/core-api/reset-password/validate**", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/ld+json",
        body: JSON.stringify({ isValid: true }),
      })
    })
    await page.route("**/core-api/reset-password/reset", async (route) => {
      await route.fulfill({ status: 204 })
    })
    await page.goto("./reset-password/form?token=valid-token")

    await expect(
      page.getByRole("heading", { name: "Zresetuj hasło" })
    ).toBeVisible()
    await page.locator("#reset-password").fill("new-password")
    await page.locator("#reset-repeat-password").fill("different-password")
    await page.getByRole("button", { name: "Zresetuj hasło" }).click()
    await expect(page.getByText("Hasła nie są identyczne.")).toBeVisible()

    await page.locator("#reset-repeat-password").fill("new-password")
    await page.getByRole("button", { name: "Zresetuj hasło" }).click()
    await expect(
      page.getByRole("heading", { name: "Hasło zostało zmienione" })
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Wróć do logowania" })
    ).toHaveAttribute("href", "/signin")
  })
})
