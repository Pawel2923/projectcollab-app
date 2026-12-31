import * as React from "react"
import { Link, Outlet, useNavigate } from "@tanstack/react-router"
import { Loader2, Menu } from "lucide-react"
import { ProjectCollabLogotype } from "@/assets/img/ProjectCollabLogotype"
import { m } from "@/paraglide/messages"
import { LanguageSegmentedToggle, LanguageSwitcher } from "@/shared/i18n"
import {
  AppHeader,
  Button,
  DropdownMenuItem,
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  ThemeSegmentedToggle,
  ThemeToggle,
} from "@/shared/ui"
import { isUserVerified } from "../../domain/models/user"
import { useUserContext } from "../context/UserContext"
import { UserSettings } from "./UserSettings"

function AuthenticatedMobileMenu() {
  const userContext = useUserContext()
  const isLoggingOut = userContext?.isLoggingOut ?? false

  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label={m.landing_nav_menu_open_aria_label()}
          >
            <Menu className="size-5" />
          </Button>
        }
      />
      <SheetContent className="flex flex-col data-[side=right]:w-full sm:data-[side=right]:w-3/4 sm:data-[side=right]:max-w-sm">
        <SheetHeader>
          <SheetTitle>{m.nav_organizations()}</SheetTitle>
          <SheetDescription>{m.landing_nav_menu_desc_user()}</SheetDescription>
        </SheetHeader>
        <div className="flex-1 space-y-4 p-4">
          <div className="space-y-2">
            <SheetClose
              render={
                <Link
                  to="/account"
                  className="flex w-full items-center justify-center rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-muted"
                >
                  {m.account_nav_settings()}
                </Link>
              }
            />
            <Button
              variant="secondary"
              onClick={() => void userContext?.logout()}
              disabled={isLoggingOut}
              className="w-full gap-2"
            >
              {m.landing_nav_log_out()}
              {isLoggingOut && <Loader2 className="size-4 animate-spin" />}
            </Button>
          </div>
          <div className="border-t border-border pt-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {m.landing_nav_menu_theme()}
            </p>
            <ThemeSegmentedToggle className="w-full" />
          </div>
          <div className="border-t border-border pt-4">
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {m.language_switcher_label()}
            </p>
            <LanguageSegmentedToggle className="w-full" />
          </div>
        </div>
        <SheetFooter>
          <SheetClose
            render={
              <Button variant="outline" className="w-full">
                {m.landing_nav_menu_close()}
              </Button>
            }
          />
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

export interface AuthenticatedLayoutProps {
  readonly searchSlot?: React.ReactNode
}

export function AuthenticatedLayout({ searchSlot }: AuthenticatedLayoutProps) {
  const navigate = useNavigate()
  const userContext = useUserContext()
  const user = userContext?.user ?? null
  const isLoading = userContext?.isLoading ?? false
  const isLoggingOut = userContext?.isLoggingOut ?? false
  const isUnverifiedUser = !isLoading && user !== null && !isUserVerified(user)

  React.useEffect(() => {
    if (isUnverifiedUser) {
      void navigate({ to: "/verify-email", replace: true })
    }
  }, [isUnverifiedUser, navigate])

  if (isUnverifiedUser) {
    return null
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        {m.common_skip_to_content()}
      </a>
      <AppHeader
        logo={
          <Link
            to="/organizations"
            aria-label={m.landing_nav_logotype_aria_label()}
            className="pt-1"
          >
            <ProjectCollabLogotype />
          </Link>
        }
        actions={
          <div className="flex items-center gap-2">
            {searchSlot}
            <ThemeToggle className="hidden sm:inline-flex" tooltip />
            <LanguageSwitcher className="hidden sm:inline-flex" tooltip />
            <div className="hidden md:flex">
              <UserSettings>
                <DropdownMenuItem render={<Link to="/account" />}>
                  {m.account_nav_settings()}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={isLoggingOut}
                  onClick={() => void userContext?.logout()}
                >
                  {m.landing_nav_log_out()}
                </DropdownMenuItem>
              </UserSettings>
            </div>
          </div>
        }
        mobileMenu={<AuthenticatedMobileMenu />}
      />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
    </div>
  )
}
