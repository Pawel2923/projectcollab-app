import * as React from "react"
import {
  createRootRouteWithContext,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router"
import type { QueryClient } from "@tanstack/react-query"
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import { ThemeProvider } from "@/shared/theme"
import { UserProvider } from "@/features/authentication"
import { I18nProvider, useLocale } from "@/shared/i18n"
import { resolveRouteTitle } from "@/shared/routing/resolve-route-title"
import { NotFoundView, RouteErrorView, TooltipProvider } from "@/shared/ui"

interface MyRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  component: RootComponent,
  errorComponent: RouteErrorView,
  notFoundComponent: NotFoundView,
})

function RouteTitleSynchronizer() {
  const { locale } = useLocale()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })

  React.useEffect(() => {
    document.title = resolveRouteTitle(pathname)
  }, [pathname, locale])

  return null
}

const isAutomatedBrowser =
  typeof navigator !== "undefined" && navigator.webdriver === true

function RootComponent() {
  const navigate = useNavigate()

  const handleLogoutRedirect = React.useCallback(async () => {
    await navigate({ to: "/signin", replace: true })
  }, [navigate])

  return (
    <ThemeProvider defaultTheme="auto" storageKey="theme">
      <UserProvider onLogoutRedirect={handleLogoutRedirect}>
        <I18nProvider>
          <RouteTitleSynchronizer />
          <TooltipProvider>
            <Outlet />
          </TooltipProvider>
        </I18nProvider>
      </UserProvider>
      {import.meta.env.DEV && !isAutomatedBrowser && (
        <>
          <TanStackRouterDevtools position="bottom-right" />
          <ReactQueryDevtools
            initialIsOpen={false}
            buttonPosition="bottom-left"
          />
        </>
      )}
    </ThemeProvider>
  )
}
