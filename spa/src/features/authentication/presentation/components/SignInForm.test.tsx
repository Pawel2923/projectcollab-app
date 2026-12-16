import * as React from "react"
import { describe, it, expect, vi } from "vitest"
import { renderToString } from "react-dom/server"
import { m } from "@/paraglide/messages"
import { SignInForm } from "./SignInForm"
import { SignInView } from "./SignInView"

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    search,
    ...props
  }: {
    children?: React.ReactNode
    to: string
    search?: Record<string, string>
    [key: string]: unknown
  }) => {
    const query = search ? `?${new URLSearchParams(search).toString()}` : ""
    return (
      <a href={`${to}${query}`} {...props}>
        {children}
      </a>
    )
  },
  useNavigate: () => vi.fn(),
}))

describe("SignInForm & SignInView", () => {
  it("renders sign in card, Google and Microsoft OAuth buttons, credentials inputs, and policy links", () => {
    const html = renderToString(<SignInForm />)

    expect(html).toContain(m.auth_sign_in_welcome_back())
    expect(html).toContain(m.auth_sign_in_subtitle())
    expect(html).toContain(m.auth_sign_in_with_microsoft())
    expect(html).toContain(m.auth_sign_in_with_google())
    expect(html).toContain(m.auth_sign_in_or_continue_with())

    expect(html).toContain('id="signin-email"')
    expect(html).toContain('id="signin-password"')
    expect(html).toContain(m.auth_sign_in_button())
    expect(html).toContain('href="/signup"')
    expect(html).toContain('href="/policy/terms?referer=%2Fsignin"')
    expect(html).toContain('href="/policy/privacy?referer=%2Fsignin"')
  })

  it("renders localized OAuth error banners for Configuration, AccessDenied, and OAuthCallback", () => {
    const configHtml = renderToString(<SignInForm error="Configuration" />)
    expect(configHtml).toContain(m.auth_configuration_error())
    expect(configHtml).toContain('role="alert"')

    const deniedHtml = renderToString(<SignInForm error="AccessDenied" />)
    expect(deniedHtml).toContain(m.auth_access_denied_error())

    const callbackHtml = renderToString(<SignInForm error="OAuthCallback" />)
    expect(callbackHtml).toContain(m.auth_general_error())
  })

  it("renders SignInView with BackButton and brand logotype link", () => {
    const html = renderToString(<SignInView />)

    expect(html).toContain(`aria-label="${m.common_back()}"`)
    expect(html).toContain(
      `aria-label="${m.landing_nav_logotype_aria_label()}"`
    )
    expect(html).toContain('href="/"')
    expect(html).toContain(m.auth_sign_in_welcome_back())
  })
})
