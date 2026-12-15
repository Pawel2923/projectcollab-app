import { Link, Outlet } from "@tanstack/react-router"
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
          <Button
            variant="secondary"
            onClick={() => void userContext?.logout()}
            disabled={isLoggingOut}
            className="w-full gap-2"
          >
            {m.landing_nav_log_out()}
            {isLoggingOut && <Loader2 className="size-4 animate-spin" />}
          </Button>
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
  const userContext = useUserContext()
  const isLoggingOut = userContext?.isLoggingOut ?? false

  return (
    <div className="min-h-screen bg-background">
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
      <main>
        <Outlet />
      </main>
    </div>
  )
}
