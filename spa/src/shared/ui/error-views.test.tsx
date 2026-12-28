import * as React from "react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { renderToString } from "react-dom/server"
import { I18nProvider, setAppLocale } from "@/shared/i18n"
import { AppErrorBoundary } from "./app-error-boundary"
import { RouteErrorView } from "./route-error-view"
import { NotFoundView } from "./not-found-view"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    ...props
  }: {
    children?: React.ReactNode
    to: string
    [key: string]: unknown
  }) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({
    invalidate: vi.fn(),
  }),
}))

describe("AppErrorBoundary, RouteErrorView, and NotFoundView", () => {
  beforeEach(async () => {
    await setAppLocale("en")
  })

  it("AppErrorBoundary renders children normally when no error occurs", () => {
    const html = renderToString(
      <I18nProvider>
        <AppErrorBoundary>
          <div>Healthy content</div>
        </AppErrorBoundary>
      </I18nProvider>
    )
    expect(html).toContain("Healthy content")
  })

  it("AppErrorBoundary derives error state from thrown errors", () => {
    const nextState = AppErrorBoundary.getDerivedStateFromError(
      new Error("Secret internal trace")
    )
    expect(nextState).toEqual({ hasError: true })
  })

  it("RouteErrorView renders localized fallback without exposing raw error details", async () => {
    const html = renderToString(
      <I18nProvider>
        <RouteErrorView
          error={new Error("SQLSTATE[08006] secret database error")}
          reset={vi.fn()}
        />
      </I18nProvider>
    )

    expect(html).toContain("Something went wrong")
    expect(html).toContain("Try again")
    expect(html).toContain('href="/"')
    expect(html).not.toContain("SQLSTATE")

    await setAppLocale("pl")
    const plHtml = renderToString(
      <I18nProvider>
        <RouteErrorView error={new Error("Boom")} reset={vi.fn()} />
      </I18nProvider>
    )
    expect(plHtml).toContain("Coś poszło nie tak")
    expect(plHtml).toContain("Spróbuj ponownie")
  })

  it("NotFoundView renders localized 404 page with link back home", async () => {
    const enHtml = renderToString(
      <I18nProvider>
        <NotFoundView />
      </I18nProvider>
    )
    expect(enHtml).toContain("404")
    expect(enHtml).toContain("Page not found")
    expect(enHtml).toContain('href="/"')

    await setAppLocale("pl")
    const plHtml = renderToString(
      <I18nProvider>
        <NotFoundView />
      </I18nProvider>
    )
    expect(plHtml).toContain("404")
    expect(plHtml).toContain("Nie znaleziono strony")
  })
})
